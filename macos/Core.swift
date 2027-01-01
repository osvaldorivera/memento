import Foundation

struct DesktopPresentation: Decodable {
    let age, span, minutes, revision, total, lived, remaining: Int
    let theme, shape, activeProfile, inspection, summary: String
    let ids, endpoints: [Int32]
    let profiles: [String]
}

@MainActor
enum Core {
    private static var cached: (Date?, Data)?
    static var directory: URL {
        ProcessInfo.processInfo.environment["MEMENTO_DIR"].map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".memento")
    }
    static var modified: Date? {
        let file = directory.appendingPathComponent("profile.json")
        return (try? file.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate
    }

    static func profile(saving input: Data? = nil) throws -> Data {
        let date = modified
        if input == nil, let cached, cached.0 == date { return cached.1 }
        if input != nil { cached = nil }
        let data = try request(input == nil ? .read : .save, input ?? Data("read".utf8))
        if input == nil { cached = (date,data) }
        return data
    }

    static func edit(_ action: String, name: String, revision: Int) throws {
        let command: [String: Any] = ["action": action, "name": name, "revision": revision]
        cached = nil
        _ = try request(.menu, JSONSerialization.data(withJSONObject: command))
    }

    static func graphics(_ mode: String) throws -> String {
        String(decoding:try request(.graphics,Data(mode.utf8)),as:UTF8.self)
    }

    static func exportData(_ ext: String, _ encoded: String) -> Data? {
        guard ext.utf8.count == 3, !encoded.isEmpty, encoded.utf8.count <= 16_777_216 else { return nil }
        let source = Array(encoded.utf8)
        let capacity = source.count / 4 * 3
        guard capacity > 0 else { return nil }
        var data = Data(count:capacity)
        let count = data.withUnsafeMutableBytes { (buffer: UnsafeMutableRawBufferPointer) in
            mm_native_export(Array(ext.utf8),3,source,source.count,buffer.bindMemory(to:UInt8.self).baseAddress,capacity)
        }
        guard blood_last_trap_code() == 0, count > 0, count <= capacity else { return nil }
        data.count = Int(count)
        return data
    }

    private enum Operation: Int32 { case read, save, menu, graphics }
    enum StoreError: Error { case invalid, conflict, unavailable }

    private static func request(_ operation: Operation, _ input: Data) throws -> Data {
        guard !input.isEmpty, input.count <= 1_048_576 else { throw StoreError.invalid }
        let path = Array(directory.path.utf8)
        let capacity = operation == .graphics ? 4 : 1_048_576
        var buffer = [UInt8](repeating:0,count:capacity)
        let length = mm_native_store(path,path.count,operation.rawValue,Array(input),input.count,&buffer,capacity)
        guard blood_last_trap_code() == 0 else { throw StoreError.unavailable }
        if length == -2 { throw StoreError.invalid }
        if length == -3 { throw StoreError.conflict }
        guard length > 0 && length <= capacity else { throw StoreError.unavailable }
        return Data(buffer.prefix(Int(length)))
    }
}
