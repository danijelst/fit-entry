import ExpoModulesCore

/// iOS copies an app's files into iCloud and computer backups unless each of them is marked.
public class PrivateStorageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PrivateStorage")

    /// A folder that the Files app does not show and that no backup contains, as a file URL.
    Function("directory") { () throws -> String in
      var folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent("FitEntry", isDirectory: true)
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      try Self.exclude(&folder)
      return folder.absoluteString
    }

    Function("excludeFromBackup") { (uri: URL) throws in
      var url = uri
      try Self.exclude(&url)
    }
  }

  private static func exclude(_ url: inout URL) throws {
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try url.setResourceValues(values)
  }
}
