import AppKit
import WebKit
import UniformTypeIdentifiers

// The Mac host owns the window and save panel. The same offline Blood module
// handles the life table and activity calculations in both graphical views.
@MainActor
final class Host: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    var window: NSWindow!
    private let page = Bundle.main.url(forResource: "memento", withExtension: "html")
    private var settings:AppWindow!
    private func decode<T:Decodable>(_ type:T.Type, call:(UnsafeMutablePointer<UInt8>?,Int)->UInt32)->T? {
        var bytes=[UInt8](repeating:0,count:8192)
        let n=Int(call(&bytes,8192))
        guard blood_last_trap_code()==0,n>0,n<=bytes.count else { return nil }
        return try? JSONDecoder().decode(type,from:Data(bytes.prefix(n)))
    }
    private func alert(_ info:AppAlert)->NSAlert {
        let alert=NSAlert()
        alert.messageText=info.title
        alert.informativeText=info.message
        for title in info.buttons { alert.addButton(withTitle:title) }
        return alert
    }
    private var saving = false
    private var desktop: Desktop?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let lang=Array(interfaceLanguage.utf8)
        let screen=NSScreen.main?.visibleFrame.size ?? .zero
        settings=decode(AppWindow.self) { mm_app_window(screen.width,screen.height,lang,lang.count,$0,$1) }
        guard let settings else { NSApp.terminate(nil); return }
        let menu=NSMenu()
        for group in settings.menus {
            let submenu=NSMenu(title:group.title)
            for command in group.shortcuts {
                submenu.addItem(withTitle:command.label,action:NSSelectorFromString(command.selector),keyEquivalent:command.key)
            }
            menu.addItem(withTitle:group.title,action:nil,keyEquivalent:"").submenu=submenu
        }
        NSApp.mainMenu = menu

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addUserScript(WKUserScript(source:"window.mementoLanguage='\(interfaceLanguage)'", injectionTime:.atDocumentStart, forMainFrameOnly:true))
        for channel in settings.channels {
            config.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:channel)
        }
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        let rect=NSRect(x:0,y:0,width:settings.width,height:settings.height)
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable, .resizable, .miniaturizable],
                          backing: .buffered, defer: false)
        window.title = settings.title
        window.appearance = NSAppearance(named: .darkAqua)
        window.minSize = NSSize(width:settings.minimumWidth,height:settings.minimumHeight)
        window.contentView = web
        window.isReleasedWhenClosed = false
        window.center()
        desktop = Desktop(showSettings: { [weak self] in self?.openSettings() },
                          showBrowser: { [weak self] in self?.openBrowser() })
        guard let page else {
            alert(settings.missing).runModal()
            NSApp.terminate(nil)
            return
        }
        web.loadFileURL(page, allowingReadAccessTo: page)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    private func openBrowser() {
        if let url = URL(string:settings.browser) { NSWorkspace.shared.open(url) }
    }

    private func openSettings() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        openSettings()
        return true
    }

    private func bundled(_ url: URL?) -> Bool {
        guard let url, let page, url.isFileURL else { return false }
        return url.standardizedFileURL.path == page.standardizedFileURL.path
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.navigationType == .linkActivated,
           action.sourceFrame.isMainFrame, bundled(action.sourceFrame.request.url),
           let url = action.request.url, url.absoluteString.utf8.count<=128, mm_external_link(Array(url.absoluteString.utf8),url.absoluteString.utf8.count) {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(action.targetFrame?.isMainFrame == true && bundled(action.request.url) ? .allow : .cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard let page else { return }
        let alert=alert(settings.interrupted)
        alert.beginSheetModal(for: window) { choice in
            if choice == .alertFirstButtonReturn { webView.loadFileURL(page, allowingReadAccessTo: page) }
            else { NSApp.terminate(nil) }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, bundled(message.frameInfo.request.url) else {
            replyHandler(nil, "Unknown page"); return
        }
        let object=message.body as? [String:Any]
        let text=(message.body as? String) ?? (object?["ext"] as? String) ?? ""
        let metadata:[String:Any]=["channel":message.name,"text":text,"object":object != nil,"saving":saving]
        guard text.utf8.count<=128,let raw=try? JSONSerialization.data(withJSONObject:metadata),
              let plan=decode(AppReply.self,call:{mm_app_message(Array(raw),raw.count,$0,$1)}) else {
            replyHandler(nil,"Invalid request");return
        }
        do {
            switch plan.operation {
            case "decline": replyHandler(false,nil);return
            case "language":
                UserDefaults.standard.set(text,forKey:plan.name)
                replyHandler(true,nil);return
            case "graphics": replyHandler(try Core.graphics(text),nil);return
            case "read","save":
                let data=plan.operation=="read" ? nil : try JSONSerialization.data(withJSONObject:message.body)
                let result=try Core.profile(saving:data)
                if data != nil { desktop?.refresh() }
                replyHandler(try JSONSerialization.jsonObject(with:result),nil);return
            case "export": break
            default: replyHandler(nil,plan.error);return
            }
        } catch { replyHandler(nil,plan.error);return }
        guard let encoded=object?["data"] as? String,let data=Core.exportData(text,encoded)
        else { replyHandler(nil,plan.error);return }
        saving = true
        let panel = NSSavePanel()
        panel.allowedContentTypes = [plan.png ? .png : .commaSeparatedText]
        panel.nameFieldStringValue = plan.name
        panel.beginSheetModal(for: window) { response in
            self.saving = false
            guard response == .OK, let dest = panel.url else { replyHandler(false, nil); return }
            do { try data.write(to: dest, options: .atomic); replyHandler(true, nil) }
            catch { replyHandler(nil, error.localizedDescription) }
        }
    }
}

MainActor.assumeIsolated {
    let host = Host()
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    app.delegate = host
    withExtendedLifetime(host) { app.run() }
}
