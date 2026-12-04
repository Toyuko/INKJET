import ExpoModulesCore
import Foundation
import UIKit
import Network
import NetworkExtension

/// Printer Console networking for iPhone and iPad.
///  - joinWifi: NEHotspotConfiguration (joinOnce) — iOS asks the user once per printer network (NEX-<MAC>).
///    Needs the Hotspot Configuration entitlement.
///  - udpBroadcast: BSD socket broadcast. Needs Apple's multicast networking entitlement (apply on day 1).
///  - tcpRequest: NWConnection; returns ONE complete TCP ADU (6-byte header + Length bytes).
///  - NexLink is Android only, so the package functions return false.
public class PrinterNetModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PrinterNet")

    AsyncFunction("deviceInfo") { () -> [String: Any] in
      ["platform": "ios", "sdkInt": 0, "abis": ["arm64"], "abis64": ["arm64"], "manufacturer": "Apple", "model": UIDevice.current.model]
    }

    AsyncFunction("joinWifi") { (ssid: String, passphrase: String?, _: Int, promise: Promise) in
      let cfg: NEHotspotConfiguration
      if let p = passphrase, !p.isEmpty {
        cfg = NEHotspotConfiguration(ssid: ssid, passphrase: p, isWEP: false)
      } else {
        cfg = NEHotspotConfiguration(ssid: ssid)
      }
      cfg.joinOnce = true
      NEHotspotConfigurationManager.shared.apply(cfg) { error in
        if let e = error as NSError? {
          if e.domain == NEHotspotConfigurationErrorDomain && e.code == NEHotspotConfigurationError.alreadyAssociated.rawValue {
            promise.resolve(true)
          } else if e.domain == NEHotspotConfigurationErrorDomain && e.code == NEHotspotConfigurationError.userDenied.rawValue {
            promise.reject("JOIN_DENIED", "Tap Join when iOS asks, to connect to \(ssid).")
          } else {
            promise.reject("JOIN_FAILED", "Couldn't join \(ssid). Check the printer is on and the Wi-Fi dongle is fully inserted.")
          }
          return
        }
        // apply() can succeed before the association completes — give it a moment.
        DispatchQueue.global().asyncAfter(deadline: .now() + 1.5) { promise.resolve(true) }
      }
    }

    AsyncFunction("leaveWifi") { (ssid: String?) -> Bool in
      if let s = ssid { NEHotspotConfigurationManager.shared.removeConfiguration(forSSID: s) }
      return true
    }

    AsyncFunction("currentSsid") { (promise: Promise) in
      NEHotspotNetwork.fetchCurrent { network in promise.resolve(network?.ssid) }
    }

    AsyncFunction("scanNexNetworks") { () -> [[String: String]] in
      [] // iOS doesn't let apps scan for Wi-Fi networks — the user types or scans the MAC from the dongle label.
    }

    AsyncFunction("udpBroadcast") { (payloadB64: String, port: Int, timeoutMs: Int, address: String) throws -> [[String: String]] in
      guard let payload = Data(base64Encoded: payloadB64) else { throw Exception(name: "BAD_PAYLOAD", description: "Invalid payload") }
      let fd = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP)
      guard fd >= 0 else { throw Exception(name: "SOCKET", description: "Couldn't open a UDP socket") }
      defer { close(fd) }
      var yes: Int32 = 1
      setsockopt(fd, SOL_SOCKET, SO_BROADCAST, &yes, socklen_t(MemoryLayout<Int32>.size))
      var tv = timeval(tv_sec: 0, tv_usec: 250_000)
      setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))

      var dest = sockaddr_in()
      dest.sin_family = sa_family_t(AF_INET)
      dest.sin_port = in_port_t(UInt16(port).bigEndian)
      inet_pton(AF_INET, address, &dest.sin_addr)
      let sent = payload.withUnsafeBytes { buf -> Int in
        withUnsafePointer(to: &dest) { ptr in
          ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sendto(fd, buf.baseAddress, payload.count, 0, $0, socklen_t(MemoryLayout<sockaddr_in>.size)) }
        }
      }
      if sent < 0 { throw Exception(name: "SEND_FAILED", description: "Broadcast blocked. Check Local Network is allowed for INKJETPRINT in Settings.") }

      var out: [[String: String]] = []
      let deadline = Date().addingTimeInterval(Double(timeoutMs) / 1000)
      var buffer = [UInt8](repeating: 0, count: 2048)
      while Date() < deadline {
        var from = sockaddr_in()
        var len = socklen_t(MemoryLayout<sockaddr_in>.size)
        let n = withUnsafeMutablePointer(to: &from) { ptr in
          ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { recvfrom(fd, &buffer, buffer.count, 0, $0, &len) }
        }
        if n > 0 {
          var addr = from.sin_addr
          var host = [CChar](repeating: 0, count: Int(INET_ADDRSTRLEN))
          inet_ntop(AF_INET, &addr, &host, socklen_t(INET_ADDRSTRLEN))
          out.append(["host": String(cString: host), "data": Data(buffer[0..<n]).base64EncodedString()])
        }
      }
      return out
    }

    AsyncFunction("tcpRequest") { (host: String, port: Int, payloadB64: String, timeoutMs: Int, promise: Promise) in
      guard let payload = Data(base64Encoded: payloadB64), let p = NWEndpoint.Port(rawValue: UInt16(port)) else {
        promise.reject("BAD_ARGS", "Invalid host, port or payload")
        return
      }
      let conn = NWConnection(host: NWEndpoint.Host(host), port: p, using: .tcp)
      let queue = DispatchQueue(label: "au.com.inkjetprint.printernet.tcp")
      var finished = false
      func finish(_ result: Result<Data, Error>) {
        queue.async {
          if finished { return }
          finished = true
          conn.cancel()
          switch result {
          case .success(let d): promise.resolve(d.base64EncodedString())
          case .failure(let e): promise.reject("TCP_FAILED", e.localizedDescription)
          }
        }
      }
      queue.asyncAfter(deadline: .now() + .milliseconds(timeoutMs)) {
        finish(.failure(NSError(domain: "PrinterNet", code: 1, userInfo: [NSLocalizedDescriptionKey: "The printer didn't answer in time."])))
      }
      conn.stateUpdateHandler = { state in
        switch state {
        case .ready:
          conn.send(content: payload, completion: .contentProcessed { err in
            if let err = err { finish(.failure(err)); return }
            conn.receive(minimumIncompleteLength: 6, maximumLength: 6) { header, _, _, err in
              guard let header = header, header.count == 6, err == nil else { finish(.failure(err ?? NSError(domain: "PrinterNet", code: 2))); return }
              let length = (Int(header[4]) << 8) | Int(header[5])
              if length == 0 { finish(.success(header)); return }
              var body = Data()
              func readMore() {
                conn.receive(minimumIncompleteLength: 1, maximumLength: length - body.count) { chunk, _, _, err in
                  if let chunk = chunk { body.append(chunk) }
                  if let err = err { finish(.failure(err)); return }
                  if body.count >= length { finish(.success(header + body)) } else { readMore() }
                }
              }
              readMore()
            }
          })
        case .failed(let e):
          finish(.failure(e))
        default:
          break
        }
      }
      conn.start(queue: queue)
    }

    Function("isPackageInstalled") { (_: String) -> Bool in false }
    AsyncFunction("launchPackage") { (_: String) -> Bool in false }
  }
}
