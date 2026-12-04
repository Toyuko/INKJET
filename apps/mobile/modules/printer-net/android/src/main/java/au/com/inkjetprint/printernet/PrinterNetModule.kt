package au.com.inkjetprint.printernet

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiConfiguration
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSpecifier
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import java.io.DataInputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import kotlin.coroutines.resume

/**
 * Printer Console networking for Android.
 *  - joinWifi: join the printer's own Wi-Fi (NEX-<MAC>) with WifiNetworkSpecifier (Android 10+) and bind the
 *    app process to it, so sockets and the Web Console WebView go to the printer. The phone stays on the site
 *    Wi-Fi for everything else once leaveWifi() unbinds.
 *  - udpBroadcast / tcpRequest: raw bytes for the ANSER NexGen protocol (framing is done in @ijp/protocol).
 *    tcpRequest returns ONE complete TCP ADU: 6-byte header, then `Length` more bytes.
 *  - isPackageInstalled / launchPackage: open ANSER NexLink (com.anser.nexlink_v2).
 */
class PrinterNetModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("NO_CONTEXT", "React context not available", null)

  private val cm: ConnectivityManager
    get() = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

  private val wifi: WifiManager
    get() = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager

  private var printerCallback: ConnectivityManager.NetworkCallback? = null
  private var printerNetwork: Network? = null

  override fun definition() = ModuleDefinition {
    Name("PrinterNet")

    AsyncFunction("deviceInfo") {
      mapOf(
        "platform" to "android",
        "sdkInt" to Build.VERSION.SDK_INT,
        "abis" to Build.SUPPORTED_ABIS.toList(),
        "abis64" to Build.SUPPORTED_64_BIT_ABIS.toList(),
        "manufacturer" to Build.MANUFACTURER,
        "model" to Build.MODEL,
      )
    }

    AsyncFunction("joinWifi") Coroutine { ssid: String, passphrase: String?, timeoutMs: Int ->
      leave()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val spec = WifiNetworkSpecifier.Builder().setSsid(ssid).apply {
          if (!passphrase.isNullOrEmpty()) setWpa2Passphrase(passphrase)
        }.build()
        val request = NetworkRequest.Builder()
          .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
          .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
          .setNetworkSpecifier(spec)
          .build()
        val network = withTimeout(timeoutMs.toLong()) {
          suspendCancellableCoroutine<Network?> { cont ->
            val cb = object : ConnectivityManager.NetworkCallback() {
              override fun onAvailable(network: Network) {
                if (cont.isActive) cont.resume(network)
              }
              override fun onUnavailable() {
                if (cont.isActive) cont.resume(null)
              }
            }
            printerCallback = cb
            cm.requestNetwork(request, cb)
            cont.invokeOnCancellation { runCatching { cm.unregisterNetworkCallback(cb) } }
          }
        } ?: throw CodedException("JOIN_FAILED", "Couldn't join $ssid. Check the printer is on and the Wi-Fi dongle is fully inserted.", null)
        printerNetwork = network
        cm.bindProcessToNetwork(network)
        true
      } else {
        @Suppress("DEPRECATION")
        val conf = WifiConfiguration().apply {
          SSID = "\"$ssid\""
          if (passphrase.isNullOrEmpty()) allowedKeyManagement.set(WifiConfiguration.KeyMgmt.NONE) else preSharedKey = "\"$passphrase\""
        }
        @Suppress("DEPRECATION")
        val id = wifi.addNetwork(conf)
        @Suppress("DEPRECATION")
        wifi.enableNetwork(id, true)
        true
      }
    }

    AsyncFunction("leaveWifi") {
      leave()
      true
    }

    AsyncFunction("currentSsid") {
      @Suppress("DEPRECATION")
      wifi.connectionInfo?.ssid?.trim('"')?.takeIf { it != "<unknown ssid>" }
    }

    /** Nearby printer networks (NEX-…) so a user can pick one instead of typing the MAC. Needs Wi-Fi scan permission. */
    AsyncFunction("scanNexNetworks") {
      @Suppress("DEPRECATION")
      wifi.startScan()
      @Suppress("DEPRECATION")
      wifi.scanResults
        .mapNotNull { r -> r.SSID?.takeIf { it.startsWith("NEX-", ignoreCase = true) }?.let { mapOf("ssid" to it, "level" to r.level.toString()) } }
        .distinctBy { it["ssid"] }
    }

    AsyncFunction("udpBroadcast") Coroutine { payloadB64: String, port: Int, timeoutMs: Int, address: String ->
      withContext(Dispatchers.IO) {
        val lock = wifi.createMulticastLock("ijp-printer-scan").apply { setReferenceCounted(false); acquire() }
        val out = mutableListOf<Map<String, String>>()
        try {
          DatagramSocket().use { sock ->
            printerNetwork?.bindSocket(sock)
            sock.broadcast = true
            sock.soTimeout = 250
            val bytes = Base64.decode(payloadB64, Base64.NO_WRAP)
            sock.send(DatagramPacket(bytes, bytes.size, InetAddress.getByName(address), port))
            val deadline = System.currentTimeMillis() + timeoutMs
            val buf = ByteArray(2048)
            while (System.currentTimeMillis() < deadline) {
              try {
                val pkt = DatagramPacket(buf, buf.size)
                sock.receive(pkt)
                out.add(mapOf("host" to (pkt.address.hostAddress ?: ""), "data" to Base64.encodeToString(pkt.data.copyOf(pkt.length), Base64.NO_WRAP)))
              } catch (_: SocketTimeoutException) {
                // keep listening until the deadline
              }
            }
          }
        } finally {
          lock.release()
        }
        out
      }
    }

    AsyncFunction("tcpRequest") Coroutine { host: String, port: Int, payloadB64: String, timeoutMs: Int ->
      withContext(Dispatchers.IO) {
        Socket().use { sock ->
          printerNetwork?.bindSocket(sock)
          sock.connect(InetSocketAddress(host, port), timeoutMs)
          sock.soTimeout = timeoutMs
          sock.getOutputStream().apply { write(Base64.decode(payloadB64, Base64.NO_WRAP)); flush() }
          val input = DataInputStream(sock.getInputStream())
          val header = ByteArray(6)
          input.readFully(header)
          val length = ((header[4].toInt() and 0xff) shl 8) or (header[5].toInt() and 0xff)
          val body = ByteArray(length)
          input.readFully(body)
          Base64.encodeToString(header + body, Base64.NO_WRAP)
        }
      }
    }

    Function("isPackageInstalled") { pkg: String ->
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          context.packageManager.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
        } else {
          @Suppress("DEPRECATION")
          context.packageManager.getPackageInfo(pkg, 0)
        }
        true
      } catch (_: PackageManager.NameNotFoundException) {
        false
      }
    }

    AsyncFunction("launchPackage") { pkg: String ->
      val intent = context.packageManager.getLaunchIntentForPackage(pkg) ?: return@AsyncFunction false
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    }

    OnDestroy { leave() }
  }

  private fun leave() {
    runCatching { cm.bindProcessToNetwork(null) }
    printerCallback?.let { runCatching { cm.unregisterNetworkCallback(it) } }
    printerCallback = null
    printerNetwork = null
  }
}
