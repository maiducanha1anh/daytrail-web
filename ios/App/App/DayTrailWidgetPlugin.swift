import Capacitor
import Foundation
import WidgetKit

/// Hands the coming tasks to the Home Screen widget, for the web app's src/native/widget.ts.
@objc(DayTrailWidgetPlugin)
class DayTrailWidgetPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "DayTrailWidgetPlugin"
    let jsName = "DayTrailWidget"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        let tasks = call.getString("tasks").map { Data($0.utf8) }
        if tasks == WidgetStore.load() {
            call.resolve()
            return
        }
        guard WidgetStore.save(tasks) else {
            call.reject("The widget's tasks could not be saved")
            return
        }
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetStore.kind)
        call.resolve()
    }
}
