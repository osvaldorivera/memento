import AppKit
import ServiceManagement
import QuartzCore

enum Placement: String, CaseIterable {
    case leftThird, leftHalf, full, rightHalf, rightThird

    func area(in frame: NSRect) -> NSRect {
        let fraction: Int32
        switch self {
        case .leftThird: fraction = -3
        case .leftHalf: fraction = -2
        case .full: fraction = 1
        case .rightHalf: fraction = 2
        case .rightThird: fraction = 3
        }
        var rect = [Double(frame.minX),Double(frame.minY),Double(frame.width),Double(frame.height)]
        mm_desktop_area(&rect,4,fraction)
        return NSRect(x:rect[0],y:rect[1],width:rect[2],height:rect[3])
    }
}

enum MementoTheme: String, CaseIterable {
    case bloodRed = "blood-red"
    case passiveBlue = "passive-blue"
    var orb: NSColor {
        self == .bloodRed
            ? NSColor(calibratedRed:0.91,green:0.35,blue:0.40,alpha:1)
            : NSColor(calibratedRed:0.48,green:0.66,blue:0.82,alpha:1)
    }
}

@MainActor
protocol WeekFieldDelegate: AnyObject {
    func inspect(_ week: Int)
}

@MainActor
final class WeekField: NSView {
    weak var delegate: WeekFieldDelegate?
    var contextMenu: NSMenu?
    var age = 0
    var span = 0
    var remainingWeeks = 0
    var minutes = 0
    var activityIDs: [Int32] = []
    var inspection: [UInt8] = []
    private static let activityColors: [CGColor] = [0x8ce3ce,0xf2cf82,0xb4a4f5,0x79ccef,0xf49762,0xb7d988].map { (rgb: Int) -> CGColor in
        let red = CGFloat(rgb >> 16) / 255
        let green = CGFloat((rgb >> 8) & 255) / 255
        let blue = CGFloat(rgb & 255) / 255
        return NSColor(srgbRed:red,green:green,blue:blue,alpha:1).cgColor
    }
    var totalWeeks = 0
    var elapsedWeeks = 0
    private var marks: [Double] = []
    private var commands: [Double] = []
    var theme = "blood-red"
    var shape = "circle"
    var profileName = "default"
    var dotScale: CGFloat = 1
    var spacingScale: CGFloat = 1
    var endpoints: [Int32] = []
    var showsMetrics = true
    private var target: NSPoint?
    private(set) var inspectedWeek = 0
    private var displayLink: Timer?
    private var replayTimer: Timer?
    private var clock=[-1.0,-1.0,-1.0,0.0]
    private var reduceMotion: Bool { NSWorkspace.shared.accessibilityDisplayShouldReduceMotion }

    override var acceptsFirstResponder: Bool { true }
    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseMoved,.mouseEnteredAndExited,.activeAlways,.inVisibleRect], owner: self))
    }
    override func mouseMoved(with event: NSEvent) {
        target = convert(event.locationInWindow, from:nil)
        if displayLink == nil && !reduceMotion {
            displayLink = Timer(timeInterval:1.0/60.0, target:self, selector:#selector(step), userInfo:nil, repeats:true)
            RunLoop.main.add(displayLink!, forMode:.common)
        }
        needsDisplay = true
    }
    override func mouseExited(with event: NSEvent) { target = nil; needsDisplay = true }
    override func mouseDown(with event: NSEvent) {
        let p = convert(event.locationInWindow, from:nil)
        guard let i = nearest(p), i < totalWeeks else { return }
        delegate?.inspect(i)
    }
    override func rightMouseDown(with event: NSEvent) { contextMenu?.popUp(positioning:nil, at:event.locationInWindow, in:nil) }
    override func keyDown(with event: NSEvent) {
        let index=mm_desktop_key(Int32(event.keyCode),Int32(inspectedWeek),Int32(totalWeeks))
        guard index>=0 else { super.keyDown(with:event); return }
        delegate?.inspect(Int(index))
    }
    func selectWeek(_ week:Int) {
        guard totalWeeks > 0 else { return }
        inspectedWeek=Int(mm_step(Int32(week),0,Int32(totalWeeks)))
        needsDisplay=true
    }
    private func nearest(_ p:NSPoint)->Int? {
        let area=gridRect
        let index=mm_desktop_hit(Int32(span),area.width,area.height,spacingScale,p.x-area.minX,p.y-area.minY)
        guard blood_last_trap_code()==0, index>=0 else { return nil }
        return Int(index)
    }
    override func viewWillMove(toWindow newWindow: NSWindow?) {
        if newWindow == nil {
            displayLink?.invalidate()
            displayLink=nil
            stopReplay()
        }
        super.viewWillMove(toWindow:newWindow)
    }
    @objc private func step() { needsDisplay = true }
    @discardableResult private func updateClock(_ event:Int32)->Bool {
        mm_desktop_clock(&clock,4,event,Int32(elapsedWeeks),ProcessInfo.processInfo.systemUptime,reduceMotion ? 1:0)
    }
    func stopReplay() {
        replayTimer?.invalidate()
        replayTimer=nil
        updateClock(0)
        needsDisplay=true
    }
    func playLifeSoFar() {
        stopReplay()
        guard updateClock(1) else { return }
        let timer=Timer(timeInterval:clock[3],target:self,selector:#selector(replayStep),userInfo:nil,repeats:true)
        replayTimer=timer
        RunLoop.main.add(timer,forMode:.common)
    }
    @objc private func replayStep() {
        if !updateClock(2) { stopReplay() }
        needsDisplay=true
    }
    private var gridRect: NSRect {
        NSRect(x:bounds.minX + 12, y:bounds.minY + 10,
               width:max(1,bounds.width - 24), height:max(1,bounds.height - (showsMetrics ? 68 : 20)))
    }
    private func formatted(_ value: Int) -> String {
        NumberFormatter.localizedString(from:NSNumber(value:value), number:.decimal)
    }
    override func draw(_ dirtyRect:NSRect) {
        let count=totalWeeks
        guard count>0, let c=NSGraphicsContext.current?.cgContext else{return}
        if showsMetrics {
            let available=max(1,bounds.width-24)
            let headerFont=NSFont.systemFont(ofSize:8,weight:.medium)
            let shortProfile=profileName.count > 16 ? String(profileName.prefix(15))+"…" : profileName
            let header="MEMENTO   /   \(shortProfile.uppercased())" as NSString
            let headerAttrs:[NSAttributedString.Key:Any]=[.font:headerFont,.foregroundColor:NSColor(calibratedWhite:1,alpha:0.66),.kern:1.05]
            let headerWidth=header.size(withAttributes:headerAttrs).width
            header.draw(at:NSPoint(x:bounds.midX-headerWidth/2,y:bounds.maxY-17),withAttributes:headerAttrs)

            let metrics:[(String,String)]=[
                (localized("AGE"),"\(age)"),
                (localized("ESTIMATE"),"\(span) \(localized("years"))"),
                (localized("WEEKS LIVED"),formatted(elapsedWeeks)),
                (localized("WEEKS LEFT"),formatted(remainingWeeks))
            ]
            let labelFont=NSFont.systemFont(ofSize:7.5,weight:.medium)
            let valueFont=NSFont.monospacedDigitSystemFont(ofSize:13,weight:.medium)
            let labelWidths=metrics.map{($0.0 as NSString).size(withAttributes:[.font:labelFont,.kern:0.55]).width}
            let valueWidths=metrics.map{($0.1 as NSString).size(withAttributes:[.font:valueFont]).width}
            let widths=zip(labelWidths,valueWidths).map{Double(max($0.0,$0.1))}
            let length=1+2*widths.count
            var row=Array(repeating:0.0,count:length)
            let scale=CGFloat(mm_metric_cards(widths,widths.count,available,&row,length))
            for index in metrics.indices where scale > 0 {
                let card=NSRect(x:bounds.minX+12+row[1+2*index],y:bounds.maxY-58,width:row[2+2*index],height:36)
                let path=CGPath(roundedRect:card,cornerWidth:6,cornerHeight:6,transform:nil)
                c.setFillColor(NSColor(calibratedWhite:0.08,alpha:0.29).cgColor)
                c.addPath(path); c.fillPath()
                c.setStrokeColor(NSColor(calibratedWhite:1,alpha:0.16).cgColor)
                c.setLineWidth(0.7); c.addPath(path); c.strokePath()
                c.setStrokeColor(NSColor(calibratedWhite:1,alpha:0.11).cgColor)
                c.move(to:NSPoint(x:card.minX+5,y:card.maxY-1))
                c.addLine(to:NSPoint(x:card.maxX-5,y:card.maxY-1)); c.strokePath()
                c.saveGState()
                c.translateBy(x:card.minX+row[0],y:card.midY)
                c.scaleBy(x:scale,y:scale)
                (metrics[index].1 as NSString).draw(at:NSPoint(x:0,y:-3),withAttributes:[
                    .font:valueFont,.foregroundColor:NSColor(calibratedWhite:1,alpha:0.96)])
                (metrics[index].0 as NSString).draw(at:NSPoint(x:0,y:-13),withAttributes:[
                    .font:labelFont,.foregroundColor:NSColor(calibratedWhite:1,alpha:0.62),.kern:0.55])
                c.restoreGState()
            }
        }
        let area=gridRect
        let length=count*6
        if marks.count != length { marks=Array(repeating:0,count:length) }
        updateClock(2)
        let diameter=CGFloat(mm_desktop_frame(&marks,length,Int32(age),Int32(span),Int32(minutes),
            area.width,area.height,spacingScale,dotScale,
            target.map{$0.x-area.minX} ?? -1,target.map{$0.y-area.minY} ?? -1,
            clock[2],clock[1]))
        guard blood_last_trap_code()==0, diameter>0 else { return }
        let nearestIndex=target.flatMap(nearest) ?? -1
        let orb=MementoTheme(rawValue:theme)?.orb ?? MementoTheme.bloodRed.orb
        let capacity=Int(mm_draw_capacity(Int32(count),Int32(endpoints.count)))
        if commands.count != capacity { commands=Array(repeating:0,count:capacity) }
        let used=Int(mm_desktop_paint(marks,length,activityIDs,activityIDs.count,endpoints,endpoints.count,
            diameter,Int32(nearestIndex),Int32(inspectedWeek),shape=="square",&commands,capacity))
        guard blood_last_trap_code()==0,used>0,used<=capacity,used%8==0 else { return }
        let palette=[orb.cgColor,NSColor.systemRed.cgColor]+Self.activityColors +
            [NSColor.white.cgColor,NSColor(calibratedRed:0.38,green:0.83,blue:0.94,alpha:1).cgColor]
        c.saveGState()
        c.translateBy(x:area.minX,y:area.minY)
        for k in stride(from:0,to:used,by:8) {
            let x=commands[k], y=commands[k+1], size=commands[k+2], radius=commands[k+3]
            let color=palette[Int(commands[k+4])], stroke=commands[k+6]
            c.setAlpha(commands[k+5])
            if commands[k+7]==1 {
                c.move(to:NSPoint(x:y,y:size))
                c.addLine(to:NSPoint(x:x,y:size))
                c.addLine(to:NSPoint(x:x,y:radius))
                c.addLine(to:NSPoint(x:y,y:radius))
            } else {
                let rect=CGRect(x:x,y:y,width:size,height:size)
                if radius<0 { c.addEllipse(in:rect) }
                else { c.addPath(CGPath(roundedRect:rect,cornerWidth:radius,cornerHeight:radius,transform:nil)) }
            }
            if stroke>0 {
                c.setStrokeColor(color)
                c.setLineWidth(stroke)
                c.strokePath()
            } else {
                c.setFillColor(color)
                c.fillPath()
            }
        }
        c.restoreGState()
        if target == nil || reduceMotion { displayLink?.invalidate(); displayLink=nil }
    }
}

// A borderless desktop-level surface covers Finder's icons only while enabled.
// The app never writes Finder defaults or moves a user's desktop files.
@MainActor
final class Desktop: NSObject, WeekFieldDelegate {
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private let prefs = UserDefaults.standard
    private var panel: NSPanel?
    private var weekField: WeekField?
    private var lastRevision: Int?
    private var timer: Timer?
    private var missionControlRestore: DispatchWorkItem?
    private var missionControlSuppressed = false
    private let showSettings: () -> Void
    private let showBrowser: () -> Void
    private func displayID(_ screen: NSScreen) -> String {
        let number = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber
        guard let id = number?.uint32Value, let uuid = CGDisplayCreateUUIDFromDisplayID(id)?.takeRetainedValue()
        else { return screen.localizedName }
        return CFUUIDCreateString(nil, uuid) as String
    }
    private var selectedScreen: NSScreen? {
        let id = prefs.string(forKey: "display")
        return NSScreen.screens.first(where: { displayID($0) == id }) ?? NSScreen.screens.first
    }
    private var enabled: Bool { !prefs.bool(forKey: "hideOverlay") }
    private var placement: Placement {
        Placement(rawValue: prefs.string(forKey: "placement") ?? "") ?? .rightHalf
    }
    private var metricsVisible: Bool { prefs.object(forKey:"showMetrics") == nil || prefs.bool(forKey:"showMetrics") }
    private func scalePreference(_ key:String)->CGFloat {
        let value=prefs.object(forKey:key) == nil ? 1.0 : prefs.double(forKey:key)
        return CGFloat(min(1.45,max(0.6,value)))
    }

    init(showSettings: @escaping () -> Void, showBrowser: @escaping () -> Void) {
        self.showSettings = showSettings
        self.showBrowser = showBrowser
        super.init()
        missionControlSuppressed = NSWorkspace.shared.frontmostApplication?.bundleIdentifier == "com.apple.dock"
        item.button?.image = NSImage(systemSymbolName: "hourglass", accessibilityDescription: "memento")
        item.button?.toolTip = "memento"
        NotificationCenter.default.addObserver(self, selector: #selector(rebuild),
            name: NSApplication.didChangeScreenParametersNotification, object: nil)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(applicationActivated(_:)),
            name: NSWorkspace.didActivateApplicationNotification, object: nil)
        NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(rebuild),
            name: NSWorkspace.didWakeNotification, object: nil)
        rebuild()
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.refresh() }
        }
    }
    private struct MenuRow: Decodable {
        enum Action: String, Decodable {
            case label = "", separator, group, open, browser, playLife, loginChanged, quit
            case hideOverlay, showMetrics, dotScale, dotSpacing, display, placement, theme, shape, select
        }
        let action: Action
        let title, group, value, shortcut: String
        let checked, enabled, literal, flag: Bool
        let revision: Int
        let number: Double
    }

    private func presentation() throws -> DesktopPresentation {
        let raw=Array(try Core.profile()), lang=Array(interfaceLanguage.utf8)
        var output=[UInt8](repeating:0,count:65536)
        var n=Int(mm_desktop_presentation(raw,raw.count,lang,lang.count,&output,output.count))
        if n>output.count && n<=2097152 {
            output=[UInt8](repeating:0,count:n)
            n=Int(mm_desktop_presentation(raw,raw.count,lang,lang.count,&output,n))
        }
        guard blood_last_trap_code()==0,n>0,n<=output.count else { throw CocoaError(.fileReadCorruptFile) }
        return try JSONDecoder().decode(DesktopPresentation.self,from:Data(output.prefix(n)))
    }

    private func makeMenu() -> NSMenu {
        let menu=NSMenu()
        let table=try? presentation()
        let screens:[[String:Any]]=NSScreen.screens.map { screen in
            ["id":displayID(screen),"name":screen.localizedName,
             "width":Int(screen.frame.width),"height":Int(screen.frame.height)]
        }
        let context:[String:Any]=[
            "enabled":enabled,"metrics":metricsVisible,"reduced":NSWorkspace.shared.accessibilityDisplayShouldReduceMotion,
            "login":SMAppService.mainApp.status == .enabled,"size":scalePreference("dotScale"),
            "spacing":scalePreference("dotSpacing"),"placement":placement.rawValue,
            "display":prefs.string(forKey:"display") ?? "","displays":screens,
            "profiles":table?.profiles ?? [],"current":table?.activeProfile ?? "",
            "theme":table?.theme ?? "","shape":table?.shape ?? "","revision":table?.revision ?? -1
        ]
        let input=Array((try? JSONSerialization.data(withJSONObject:context)) ?? Data())
        var output=[UInt8](repeating:0,count:16384)
        func render() -> Int {
            let capacity=output.count
            return Int(mm_desktop_menu(input,input.count,&output,capacity))
        }
        var n=render()
        if n>output.count && n<=16_777_216 {
            output=Array(repeating:0,count:n)
            n=render()
        }
        guard blood_last_trap_code()==0,n>0,n<=output.count,
              let rows=try? JSONDecoder().decode([MenuRow].self,from:Data(output.prefix(n))) else {
            menu.addItem(withTitle:localized("Open memento…"),action:#selector(open),keyEquivalent:",").target=self
            menu.addItem(withTitle:localized("Quit memento"),action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
            return menu
        }
        var groups=[String:NSMenu]()
        for row in rows {
            let parent=groups[row.group] ?? menu
            if row.action == .separator { parent.addItem(.separator()); continue }
            let title=row.literal ? row.title : localized(row.title)
            let selector:Selector? = row.enabled && row.action != .label && row.action != .group ? #selector(performMenu(_:)) : nil
            let entry=parent.addItem(withTitle:title,action:selector,keyEquivalent:row.shortcut)
            if row.action == .group {
                let submenu=NSMenu(title:title)
                groups[row.title]=submenu
                entry.submenu=submenu
                continue
            }
            entry.target=self
            entry.state=row.checked ? .on : .off
            entry.isEnabled=row.enabled
            entry.representedObject=row
            if row.action == .placement { entry.image=Placement(rawValue:row.value)?.icon }
        }
        return menu
    }

    @objc private func loginChanged() {
        do {
            let service = SMAppService.mainApp
            if service.status == .enabled { try service.unregister() }
            else { try service.register() }
            if service.status == .requiresApproval { SMAppService.openSystemSettingsLoginItems() }
        } catch { NSApp.presentError(error) }
        item.menu = makeMenu()
    }

    @objc private func open() { showSettings() }
    @objc private func applicationActivated(_ notification:Notification) {
        let app=notification.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
        missionControlRestore?.cancel()
        missionControlRestore=nil
        transition(dock:app?.bundleIdentifier=="com.apple.dock",deferred:false)
    }
    private func transition(dock:Bool,deferred:Bool) {
        var values=[Double](repeating:0,count:3)
        let reduced=NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        let action=mm_desktop_transition(dock ? 1:0,deferred ? 1:0,reduced ? 1:0,&values,3)
        if action==2 {
            let restore=DispatchWorkItem { [weak self] in
                let front=NSWorkspace.shared.frontmostApplication?.bundleIdentifier
                self?.transition(dock:front=="com.apple.dock",deferred:true)
            }
            missionControlRestore=restore
            DispatchQueue.main.asyncAfter(deadline:.now()+values[2],execute:restore)
            return
        }
        let suppressed=values[0]==0
        guard action==1,missionControlSuppressed != suppressed else { return }
        missionControlSuppressed=suppressed
        guard let panel else { return }
        NSAnimationContext.runAnimationGroup { context in
            context.duration=values[1]
            context.timingFunction=CAMediaTimingFunction(name:suppressed ? .easeIn : .easeOut)
            panel.animator().alphaValue = values[0]
        }
    }
    @objc private func performMenu(_ sender:NSMenuItem) {
        guard let row=sender.representedObject as? MenuRow, row.enabled else { return }
        let key=row.action.rawValue
        switch row.action {
        case .label, .separator, .group: return
        case .open: showSettings()
        case .browser: showBrowser()
        case .quit: NSApp.terminate(sender)
        case .loginChanged: loginChanged()
        case .playLife: weekField?.playLifeSoFar()
        case .theme, .shape, .select:
            guard row.revision >= 0 else { return }
            do { try Core.edit(key, name:row.value, revision:row.revision) }
            catch { NSApp.presentError(error) }
            lastRevision=nil
            if weekField == nil { item.menu=makeMenu() } else { refresh() }
        case .dotScale, .dotSpacing:
            prefs.set(row.number,forKey:key)
            weekField?.dotScale=scalePreference("dotScale")
            weekField?.spacingScale=scalePreference("dotSpacing")
            weekField?.needsDisplay=true
            item.menu=makeMenu()
            weekField?.contextMenu=item.menu
        case .hideOverlay, .showMetrics:
            prefs.set(row.flag,forKey:key)
            rebuild()
        case .placement, .display:
            prefs.set(row.value.isEmpty ? nil : row.value,forKey:key)
            if row.action == .placement { prefs.set(row.flag,forKey:"hideOverlay") }
            rebuild()
        }
    }

    @objc func rebuild() {
        panel?.orderOut(nil)
        panel = nil
        weekField = nil
        lastRevision = nil
        item.menu = makeMenu()
        guard enabled, let screen = selectedScreen else { return }
        let window = NSPanel(contentRect: screen.frame, styleMask: [.borderless, .nonactivatingPanel],
                             backing: .buffered, defer: false)
        window.level = NSWindow.Level(rawValue:Int(CGWindowLevelForKey(.desktopIconWindow))+1)
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.hidesOnDeactivate = false
        window.isExcludedFromWindowsMenu = true
        window.isReleasedWhenClosed = false
        window.hasShadow = false
        window.alphaValue = missionControlSuppressed ? 0 : 1
        window.backgroundColor = .clear
        window.appearance = NSAppearance(named: .darkAqua)
        window.setFrame(screen.frame, display: false)
        let root = NSView(frame: NSRect(origin: .zero, size: screen.frame.size))
        window.contentView = root
        root.wantsLayer = true
        root.menu = makeMenu()
        let visible = screen.visibleFrame.offsetBy(dx: -screen.frame.minX, dy: -screen.frame.minY)
        let area = placement.area(in: visible).insetBy(dx: 20, dy: 20)
        let dots = WeekField(frame: area)
        dots.delegate = self
        dots.dotScale=scalePreference("dotScale")
        dots.spacingScale=scalePreference("dotSpacing")
        dots.contextMenu = root.menu
        root.addSubview(dots)
        weekField = dots
        panel = window
        refresh()
        item.menu=makeMenu()
        dots.contextMenu=item.menu
        window.orderFrontRegardless()
    }

    private var stamp: Date?
    func refresh() {
        guard let dots = weekField else { return }
        let modified = Core.modified
        if lastRevision != nil && stamp == modified { return }
        do {
            let model=try presentation()
            dots.activityIDs=model.ids
            dots.inspection=Array(model.inspection.utf8)
            dots.stopReplay()
            dots.age=model.age
            dots.span=model.span
            dots.minutes=model.minutes
            dots.totalWeeks=model.total
            dots.elapsedWeeks=model.lived
            dots.remainingWeeks=model.remaining
            dots.selectWeek(dots.elapsedWeeks)
            dots.profileName = model.activeProfile
            dots.theme = model.theme
            dots.shape = model.shape
            dots.endpoints = model.endpoints
            dots.showsMetrics = metricsVisible
            dots.setAccessibilityLabel(model.summary)
            dots.needsDisplay = true
            stamp = modified
            lastRevision = model.revision
            item.menu=makeMenu()
            dots.contextMenu=item.menu
        } catch {
            dots.setAccessibilityLabel(localized("Could not load the memento profile. Open settings."))
            lastRevision = nil
        }
    }
    func inspect(_ week: Int) {
        guard let field=weekField, week>=0, week<field.totalWeeks else { return }
        weekField?.selectWeek(week)
        let lang=Array(interfaceLanguage.utf8)
        var label=[UInt8](repeating:0,count:16384)
        let n=Int(mm_description(field.inspection,field.inspection.count,Int32(week),lang,lang.count,&label,16384))
        guard blood_last_trap_code()==0,n>0,n<=label.count else { return }
        field.setAccessibilityLabel(String(decoding:label.prefix(n),as:UTF8.self))
    }
}

extension Placement {
    var icon: NSImage {
        let image = NSImage(size: NSSize(width: 24, height: 16), flipped: false) { _ in
            NSColor.black.set()
            let frame = NSRect(x: 1, y: 1, width: 22, height: 14)
            NSBezierPath(roundedRect: frame, xRadius: 3, yRadius: 3).stroke()
            let fill = self.area(in: frame.insetBy(dx: 2, dy: 2))
            NSBezierPath(roundedRect: fill, xRadius: 1, yRadius: 1).fill()
            return true
        }
        image.isTemplate = true
        return image
    }
}
