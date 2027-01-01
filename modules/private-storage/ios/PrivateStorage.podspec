Pod::Spec.new do |s|
  s.name           = 'PrivateStorage'
  s.version        = '1.0.0'
  s.summary        = 'Keeps files of Fit Entry out of iCloud and computer backups'
  s.author         = 'Fit Entry'
  s.homepage       = 'https://github.com/danijelst/fit-app'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
