import Foundation

/// A task as src/native/widget.ts writes it.
struct WidgetTask: Decodable {
    let completed: Bool
    let date: String
    let endTime: String
    let group: String
    let name: String
    let startTime: String

    var start: Date? { Self.moment(date, startTime) }
    var end: Date? { Self.moment(date, endTime) }

    private static func moment(_ date: String, _ time: String) -> Date? {
        let day = date.split(separator: "-").compactMap { Int($0) }
        let clock = time.split(separator: ":").compactMap { Int($0) }
        guard day.count == 3, clock.count >= 2 else { return nil }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: day[0], month: day[1], day: day[2], hour: clock[0], minute: clock[1]))
    }
}

/// The three lines of the widget: the same words as the card on the Today page.
struct NextTask {
    let above: String
    let title: String
    let below: String

    static let example = NextTask(above: "Tiếp theo, sau 30 phút", title: "Gọi điện cho ông bà", below: "11:00 đến 12:00")
    static let unknown = NextTask(above: "DayTrail", title: "Việc tiếp theo", below: "Mở DayTrail để xem ở đây.")

    /// `tasks` is nil before logging in, or when the app has not left anything yet.
    static func at(_ now: Date, in tasks: [WidgetTask]?) -> NextTask {
        guard let tasks else { return unknown }
        let calendar = Calendar(identifier: .gregorian)
        let dated = tasks.compactMap { task -> (task: WidgetTask, start: Date, end: Date)? in
            guard let start = task.start, let end = task.end else { return nil }
            return (task, start, end)
        }.sorted { $0.start < $1.start }
        let today = dated.filter { calendar.isDate($0.start, inSameDayAs: now) }
        let left = today.filter { !$0.task.completed }

        if let running = left.first(where: { $0.start <= now && now < $0.end }) {
            return NextTask(above: "Đang diễn ra, còn \(duration(from: now, to: running.end))", title: running.task.name, below: hours(running.task))
        }
        if let next = left.first(where: { $0.start > now }) {
            return NextTask(above: "Tiếp theo, sau \(duration(from: now, to: next.start))", title: next.task.name, below: hours(next.task))
        }
        if !left.isEmpty {
            return NextTask(above: "Đã hết giờ dự kiến", title: "Còn \(left.count) việc chưa xong", below: "Mở DayTrail để đánh dấu xong.")
        }
        if let later = dated.first(where: { !$0.task.completed && $0.start > now }) {
            return NextTask(above: day(later.start, now: now, calendar: calendar), title: later.task.name, below: hours(later.task))
        }
        return today.isEmpty
            ? NextTask(above: "Một ngày còn trống", title: "Bạn muốn làm gì hôm nay?", below: "Thêm một việc nhỏ để bắt đầu.")
            : NextTask(above: "Hôm nay trọn vẹn", title: "Bạn đã xong mọi việc", below: "Dành một phút viết nhật ký nhé.")
    }

    private static func hours(_ task: WidgetTask) -> String {
        "\(task.startTime) đến \(task.endTime)" + (task.group.isEmpty ? "" : " · \(task.group)")
    }

    private static func duration(from now: Date, to then: Date) -> String {
        let minutes = max(1, Int((then.timeIntervalSince(now) / 60).rounded(.up)))
        guard minutes >= 60 else { return "\(minutes) phút" }
        let rest = minutes % 60
        return "\(minutes / 60) giờ" + (rest == 0 ? "" : " \(rest) phút")
    }

    private static func day(_ date: Date, now: Date, calendar: Calendar) -> String {
        if let tomorrow = calendar.date(byAdding: .day, value: 1, to: now), calendar.isDate(date, inSameDayAs: tomorrow) { return "Ngày mai" }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "vi_VN")
        formatter.dateFormat = "EEEE, d/M"
        return formatter.string(from: date)
    }
}
