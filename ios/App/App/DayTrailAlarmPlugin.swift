import Capacitor
import Foundation
import SwiftUI
#if canImport(AlarmKit)
import AlarmKit
#endif

/// Real alarms for the web app's src/native/alarm.ts. They ring through silent mode and need iOS 26.
@objc(DayTrailAlarmPlugin)
class DayTrailAlarmPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "DayTrailAlarmPlugin"
    let jsName = "DayTrailAlarm"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "replace", returnType: CAPPluginReturnPromise)
    ]

    @objc func requestPermission(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                let state = try? await AlarmManager.shared.requestAuthorization()
                call.resolve(["granted": state == .authorized])
            }
            return
        }
        #endif
        call.resolve(["granted": false])
    }

    /// Cancels the group's alarms, then schedules the new ones in order until the phone refuses one.
    @objc func replace(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            guard let group = call.getString("group") else {
                call.reject("group is required")
                return
            }
            let alarms = (call.getArray("alarms") ?? []).compactMap { $0 as? JSObject }.compactMap(NewAlarm.init)
            Task {
                call.resolve(["scheduled": await AlarmGroups.shared.replace(group, with: alarms)])
            }
            return
        }
        #endif
        call.resolve(["scheduled": 0])
    }
}

/// Registers the app's own plugins; Capacitor only finds plugins from packages on its own.
class DayTrailViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(DayTrailAlarmPlugin())
        bridge?.registerPluginInstance(DayTrailWidgetPlugin())
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
private struct DayTrailAlarmMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
private struct NewAlarm: Sendable {
    let schedule: Alarm.Schedule
    let title: String

    init?(_ value: JSObject) {
        guard let title = value["title"] as? String else { return nil }
        self.title = title
        if let at = (value["at"] as? NSNumber)?.doubleValue {
            schedule = .fixed(Date(timeIntervalSince1970: at / 1000))
        } else if let hour = (value["hour"] as? NSNumber)?.intValue, let minute = (value["minute"] as? NSNumber)?.intValue {
            let everyDay: [Locale.Weekday] = [.monday, .tuesday, .wednesday, .thursday, .friday, .saturday, .sunday]
            schedule = .relative(.init(time: .init(hour: hour, minute: minute), repeats: .weekly(everyDay)))
        } else {
            return nil
        }
    }
}

/// Remembers which alarms belong to which kind of reminder, one change at a time.
@available(iOS 26.0, *)
private actor AlarmGroups {
    static let shared = AlarmGroups()

    func replace(_ group: String, with alarms: [NewAlarm]) async -> Int {
        let key = "daytrail-alarms-\(group)"
        for id in (UserDefaults.standard.stringArray(forKey: key) ?? []).compactMap(UUID.init) {
            try? AlarmManager.shared.cancel(id: id)
        }
        UserDefaults.standard.removeObject(forKey: key)
        guard !alarms.isEmpty, AlarmManager.shared.authorizationState == .authorized else { return 0 }

        var scheduled: [String] = []
        for alarm in alarms {
            let id = UUID()
            // Saved first, so an alarm can always be cancelled even if the app is closed right here.
            UserDefaults.standard.set(scheduled + [id.uuidString], forKey: key)
            let alert = AlarmPresentation.Alert(
                title: LocalizedStringResource("\(alarm.title)"),
                stopButton: AlarmButton(text: "Tắt", textColor: .white, systemImageName: "stop.circle")
            )
            let attributes = AlarmAttributes<DayTrailAlarmMetadata>(
                presentation: AlarmPresentation(alert: alert),
                metadata: DayTrailAlarmMetadata(),
                tintColor: Color(red: 0.29, green: 0.42, blue: 0.26)
            )
            do {
                _ = try await AlarmManager.shared.schedule(id: id, configuration: .alarm(schedule: alarm.schedule, attributes: attributes))
                scheduled.append(id.uuidString)
            } catch {
                break
            }
        }
        UserDefaults.standard.set(scheduled, forKey: key)
        return scheduled.count
    }
}
#endif
