import AppKit

let overlayLevel = CGWindowLevelForKey(.desktopIconWindow) + 1
let normalLevel = CGWindowLevelForKey(.normalWindow)
guard overlayLevel < normalLevel else {
    fatalError("memento desktop field must remain below ordinary application windows")
}
print("PASS: desktop field level \(overlayLevel) remains below app window level \(normalLevel)")
