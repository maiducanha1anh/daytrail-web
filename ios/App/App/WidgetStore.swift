import Foundation
import Security

/// What the app leaves for its widget. Both targets contain this file.
///
/// The usual App Group is not available when the app is signed with a free Apple ID, for example by
/// Sideloadly. The Keychain is: that signature gives the app and the widget the same Keychain group,
/// which iOS uses when no group is named. So no group may be named here.
enum WidgetStore {
    static let kind = "DayTrailNextTask"

    private static let item: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.daytrail.widget",
        kSecAttrAccount as String: "tasks"
    ]

    static func load() -> Data? {
        var query = item
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess else { return nil }
        return result as? Data
    }

    /// Replaces the tasks; nil removes them, as after logging out.
    static func save(_ data: Data?) -> Bool {
        SecItemDelete(item as CFDictionary)
        guard let data else { return true }
        var new = item
        new[kSecValueData as String] = data
        // The widget also refreshes while the phone is locked.
        new[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        return SecItemAdd(new as CFDictionary, nil) == errSecSuccess
    }
}
