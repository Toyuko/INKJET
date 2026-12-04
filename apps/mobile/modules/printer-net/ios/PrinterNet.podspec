Pod::Spec.new do |s|
  s.name           = 'PrinterNet'
  s.version        = '1.0.0'
  s.summary        = 'INKJETPRINT printer networking: hotspot join, UDP broadcast, TCP request'
  s.author         = 'INKJETPRINT Pty Ltd'
  s.homepage       = 'https://inkjetprint.com.au'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'NetworkExtension', 'Network'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
