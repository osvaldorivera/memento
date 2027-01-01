// Drive the real AppKit storage adapter without launching a window.
import Foundation

@main
struct StoreCheck {
    @MainActor static func main() {
        guard ProcessInfo.processInfo.environment["MEMENTO_DIR"] != nil else { exit(1) }
        do {
            let data: Data
            switch CommandLine.arguments.last {
            case "--profile": data = try Core.profile()
            case "--save-profile": data = try Core.profile(saving: FileHandle.standardInput.readDataToEndOfFile())
            case "--desktop-edit":
                struct Edit: Decodable { let action, name: String; let revision: Int }
                let edit = try JSONDecoder().decode(Edit.self, from:FileHandle.standardInput.readDataToEndOfFile())
                try Core.edit(edit.action,name:edit.name,revision:edit.revision)
                data = try Core.profile()
            case "--png", "--csv":
                let type = CommandLine.arguments.last == "--png" ? "png" : "csv"
                let encoded = String(decoding:FileHandle.standardInput.readDataToEndOfFile(),as:UTF8.self)
                guard let output = Core.exportData(type,encoded) else { exit(2) }
                data = output
            case "--graphics":
                let mode = String(decoding:FileHandle.standardInput.readDataToEndOfFile(),as:UTF8.self)
                data = Data(try Core.graphics(mode).utf8)
            default: exit(2)
            }
            FileHandle.standardOutput.write(data)
        } catch Core.StoreError.invalid { exit(2) }
          catch Core.StoreError.conflict { exit(3) }
          catch { exit(1) }
    }
}
