import SwiftUI
import WidgetKit

struct NextTaskEntry: TimelineEntry {
    let date: Date
    let next: NextTask
}

struct NextTaskProvider: TimelineProvider {
    /// iOS redraws the widget from these prepared entries, so the minutes count down without the app.
    private static let step: TimeInterval = 5 * 60
    private static let entries = 12 * 12

    func placeholder(in context: Context) -> NextTaskEntry {
        NextTaskEntry(date: Date(), next: .example)
    }

    func getSnapshot(in context: Context, completion: @escaping (NextTaskEntry) -> Void) {
        let now = Date()
        completion(NextTaskEntry(date: now, next: context.isPreview ? .example : .at(now, in: savedTasks())))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NextTaskEntry>) -> Void) {
        let now = Date()
        let tasks = savedTasks()
        // On the round five minutes, where tasks usually start and end.
        let first = (now.timeIntervalSince1970 / Self.step).rounded(.up) * Self.step
        let dates = [now] + (0..<Self.entries).map { Date(timeIntervalSince1970: first + Double($0) * Self.step) }.filter { $0 > now }
        completion(Timeline(entries: dates.map { NextTaskEntry(date: $0, next: .at($0, in: tasks)) }, policy: .atEnd))
    }

    private func savedTasks() -> [WidgetTask]? {
        WidgetStore.load().flatMap { try? JSONDecoder().decode([WidgetTask].self, from: $0) }
    }
}

private extension Color {
    static let forest = Color(red: 0x23 / 255, green: 0x44 / 255, blue: 0x38 / 255)
    static let hill = Color(red: 0x6F / 255, green: 0x9A / 255, blue: 0x5B / 255)
    static let sun = Color(red: 0xF2 / 255, green: 0xB8 / 255, blue: 0x4B / 255)
    static let paper = Color(red: 0xFF / 255, green: 0xFA / 255, blue: 0xF0 / 255)
    static let mist = Color(red: 0xDF / 255, green: 0xE7 / 255, blue: 0xCF / 255)
}

/// The drawing of src/Logo.tsx, in its 64 by 64 coordinates.
private struct DawnTrail: View {
    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 64, y: size.height / 64)
            context.fill(Path(ellipseIn: CGRect(x: 32.5, y: 13.5, width: 17, height: 17)), with: .color(.sun))

            var hill = Path()
            hill.move(to: CGPoint(x: 0, y: 41))
            hill.addCurve(to: CGPoint(x: 36, y: 37), control1: CGPoint(x: 12, y: 31), control2: CGPoint(x: 25, y: 31))
            hill.addCurve(to: CGPoint(x: 64, y: 35), control1: CGPoint(x: 47, y: 43), control2: CGPoint(x: 56, y: 42))
            hill.addLine(to: CGPoint(x: 64, y: 64))
            hill.addLine(to: CGPoint(x: 0, y: 64))
            hill.closeSubpath()
            context.fill(hill, with: .color(.hill))

            var trail = Path()
            trail.move(to: CGPoint(x: 17, y: 65))
            trail.addCurve(to: CGPoint(x: 42, y: 46), control1: CGPoint(x: 16, y: 54), control2: CGPoint(x: 43, y: 54))
            trail.addCurve(to: CGPoint(x: 33.5, y: 36), control1: CGPoint(x: 41.5, y: 42), control2: CGPoint(x: 33, y: 41))
            trail.addLine(to: CGPoint(x: 36, y: 37))
            trail.addCurve(to: CGPoint(x: 50, y: 46.5), control1: CGPoint(x: 36, y: 40), control2: CGPoint(x: 49.5, y: 40.2))
            trail.addCurve(to: CGPoint(x: 37, y: 65), control1: CGPoint(x: 51, y: 55), control2: CGPoint(x: 35, y: 55))
            trail.closeSubpath()
            context.fill(trail, with: .color(.paper))
        }
        .accessibilityHidden(true)
    }
}

struct NextTaskView: View {
    @Environment(\.widgetFamily) private var family
    let next: NextTask

    private var isSmall: Bool { family == .systemSmall }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(next.above).font(.caption).foregroundStyle(Color.mist).lineLimit(2)
            Text(next.title)
                .font(.system(isSmall ? .headline : .title3, design: .serif).weight(.semibold))
                .foregroundStyle(Color.paper)
                .lineLimit(isSmall ? 3 : 2)
                .minimumScaleFactor(0.85)
                .privacySensitive()
            Text(next.below).font(.caption).foregroundStyle(Color.mist).lineLimit(2)
            Spacer(minLength: 0)
        }
        .padding(.trailing, isSmall ? 0 : 96)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .containerBackground(for: .widget) {
            ZStack(alignment: .bottomTrailing) {
                Color.forest
                DawnTrail()
                    .frame(width: isSmall ? 76 : 132, height: isSmall ? 76 : 132)
                    .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.3)], startPoint: .leading, endPoint: .trailing))
            }
        }
    }
}

@main
struct DayTrailWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetStore.kind, provider: NextTaskProvider()) { entry in
            NextTaskView(next: entry.next)
        }
        .configurationDisplayName("Việc tiếp theo")
        .description("Việc đang làm hoặc sắp tới trong DayTrail.")
        .supportedFamilies([.systemMedium, .systemSmall])
    }
}
