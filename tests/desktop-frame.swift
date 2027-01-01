// Exercise the actual Swift -> Blood static library boundary without a window.
for (width,height) in [(236.0,352.0),(496,692),(1416,782),(2536,1012)] {
    for spacing in [0.76,1,1.24] {
        let count=Int(mm_weeks(81)), lived=Int(mm_weeks(35))
        var ids=Array(repeating:Int32(0),count:lived)
        precondition(mm_activity_slots([480,60],2,&ids,lived))
        precondition(ids[606]==1 && ids[607]==2 && ids[682]==2 && ids[683]==0)
        precondition(!mm_activity_slots([480,961],2,&ids,lived))
        precondition(count==4212 && lived==1820)
        let length=count*6
        var dots=Array(repeating:0.0,count:length)
        let diameter=mm_desktop_frame(&dots,length,35,81,480,width,height,spacing,1.4,-1,-1,-1,-1)
        precondition(blood_last_trap_code()==0 && diameter>0)
        let original=dots
        let hovered=100*6
        let replay=mm_desktop_frame(&dots,length,35,81,480,width,height,spacing,1.4,
            original[hovered],original[hovered+1],-1,5)
        precondition(blood_last_trap_code()==0 && replay==diameter && dots[hovered+5]>0)
        for i in 0..<count {
            let k=i*6
            precondition(dots[k]==original[k] && dots[k+1]==original[k+1])
            precondition(mm_desktop_hit(81,width,height,spacing,dots[k],dots[k+1])==i)
            precondition(original[k+2]==Double(mm_state(Int32(i),Int32(lived))))
            precondition(dots[k+2]==(i==lived ? 1 : i<lived/2 ? 0 : 2))
            precondition((dots[k+3]==1)==mm_marked(Int32(i),480,Int32(lived)))
            precondition(dots[k+4]<diameter/2)
        }
    }
}
print("PASS: native Blood frame, inspection, activity, fixed hover and replay")

for (language,expected) in [("es","Semana"),("fr","Semaine"),("pt","Semana"),("ja","週")] {
    let locale = Array((language+"-XX").utf8)
    var code = [UInt8](repeating:0,count:2)
    precondition(mm_language(locale,locale.count,&code,2)==2)
    let input = Array("Week".utf8)
    var label = [UInt8](repeating:0,count:64)
    let length = Int(mm_localize(code,2,input,input.count,&label,64))
    precondition(String(decoding:label.prefix(length),as:UTF8.self)==expected)
}
print("PASS: native Blood language selection and menu labels")

import Foundation
let context = Array(#"{"enabled":true,"metrics":false,"reduced":true,"login":false,"size":1,"spacing":1,"placement":"rightHalf","display":"","displays":[],"profiles":["quit"],"current":"quit","theme":"blood-red","shape":"circle","revision":42}"#.utf8)
var commands = [UInt8](repeating:0,count:32768)
let used = Int(mm_desktop_menu(context,context.count,&commands,commands.count))
precondition(used>0 && used<=commands.count && blood_last_trap_code()==0)
let menu = try JSONSerialization.jsonObject(with:Data(commands.prefix(used))) as! [[String:Any]]
func command(_ id:String) -> [String:Any] { menu.first{($0["action"] as? String)==id}! }
precondition(command("showMetrics")["flag"] as? Bool == true)
precondition(command("hideOverlay")["flag"] as? Bool == true)
precondition(command("playLife")["enabled"] as? Bool == false)
precondition(command("select")["value"] as? String == "quit")
precondition(command("select")["revision"] as? Int == 42)
precondition(command("select")["literal"] as? Bool == true)
print("PASS: native menu command values, literal profile names and reduced motion")

let modelBytes=Array(#"{"age":1,"span":80,"minutes":720,"task":"Read","revision":10,"milestones":[]}"#.utf8)
let english=Array("en".utf8)
var modelOutput=[UInt8](repeating:0,count:65536)
let modelSize=Int(mm_desktop_presentation(modelBytes,modelBytes.count,english,2,&modelOutput,65536))
precondition(modelSize>0 && modelSize<=65536)
let presentation=try JSONSerialization.jsonObject(with:Data(modelOutput.prefix(modelSize))) as! [String:Any]
let ids=presentation["ids"] as! [Int]
precondition(ids.count==52 && ids[25]==1 && ids[26]==0)
precondition(presentation["remaining"] as? Int == 4108)
let inspection=Array((presentation["inspection"] as! String).utf8)
let descriptionSize=Int(mm_description(inspection,inspection.count,0,english,2,&modelOutput,65536))
let spoken=String(decoding:modelOutput.prefix(descriptionSize),as:UTF8.self)
precondition(spoken.contains("Read") && spoken.contains("Inspection only. Profile unchanged."))
print("PASS: native active profile, ordered activity slots and read-only inspection")
