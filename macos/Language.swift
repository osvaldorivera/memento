import Foundation

func languageCode(_ tag: String) -> String? {
    let input = Array(tag.utf8)
    guard !input.isEmpty else { return nil }
    var result = [UInt8](repeating:0, count:2)
    guard mm_language(input,input.count,&result,2) == 2 else { return nil }
    return String(decoding:result,as:UTF8.self)
}

var interfaceLanguage: String {
    let preference = UserDefaults.standard.string(forKey:"memento.language") ?? ProcessInfo.processInfo.environment["MEMENTO_LANG"]
    if let preference, let code = languageCode(preference) { return code }
    return Locale.preferredLanguages.lazy.compactMap(languageCode).first ?? "en"
}

func localized(_ key: String) -> String {
    let lang = interfaceLanguage
    guard lang != "en", !key.isEmpty else { return key }
    let code = Array(lang.utf8), input = Array(key.utf8)
    let capacity = 512
    var result = [UInt8](repeating:0,count:capacity)
    let size = Int(mm_localize(code,code.count,input,input.count,&result,capacity))
    guard size > 0, size <= capacity else { return key }
    return String(decoding:result.prefix(size),as:UTF8.self)
}
