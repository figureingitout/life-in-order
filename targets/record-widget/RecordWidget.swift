import AppIntents
import SwiftUI
import WidgetKit

// Opening this link starts a recording in Life In Order.
let recordURL = URL(string: "lifeinorder://record")!

struct RecordEntry: TimelineEntry {
  let date: Date
}

struct RecordProvider: TimelineProvider {
  func placeholder(in context: Context) -> RecordEntry { RecordEntry(date: .now) }
  func getSnapshot(in context: Context, completion: @escaping (RecordEntry) -> Void) {
    completion(RecordEntry(date: .now))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<RecordEntry>) -> Void) {
    completion(Timeline(entries: [RecordEntry(date: .now)], policy: .never))
  }
}

// Same look as the app's Audio button: headphones, gray at rest, the app's green accent.
let appGray = Color(red: 0.702, green: 0.725, blue: 0.761)
let appGreen = Color(red: 0.471, green: 0.886, blue: 0.765)
let appCard = Color(red: 0.114, green: 0.122, blue: 0.133)

// The Lock Screen widget: a round headphones button, or a small "Record" bar.
struct RecordLockView: View {
  @Environment(\.widgetFamily) var family

  var body: some View {
    Group {
      if family == .accessoryRectangular {
        HStack(spacing: 6) {
          Image(systemName: "headphones")
          Text("Record").font(.headline)
        }
      } else {
        ZStack {
          AccessoryWidgetBackground()
          Image(systemName: "headphones").font(.title2)
        }
      }
    }
    .widgetURL(recordURL)
    .containerBackground(for: .widget) {}
  }
}

struct RecordLockWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "RecordLock", provider: RecordProvider()) { _ in
      RecordLockView()
    }
    .configurationDisplayName("Record")
    .description("Start a recording in Life In Order.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular])
  }
}

// The Home Screen widget: the app's headphones button on the app's dark card.
struct RecordHomeView: View {
  var body: some View {
    VStack(spacing: 10) {
      ZStack {
        Circle().stroke(appGreen, lineWidth: 2.5).frame(width: 64, height: 64)
        Image(systemName: "headphones").font(.system(size: 28, weight: .semibold)).foregroundStyle(appGray)
      }
      Text("Record").font(.system(size: 15, weight: .semibold)).foregroundStyle(appGreen)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .widgetURL(recordURL)
    .containerBackground(appCard, for: .widget)
  }
}

struct RecordHomeWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "RecordHome", provider: RecordProvider()) { _ in
      RecordHomeView()
    }
    .configurationDisplayName("Record")
    .description("Start a recording in Life In Order.")
    .supportedFamilies([.systemSmall])
  }
}

// The Control Center / Lock Screen control (iOS 18): opens the app and starts recording.
struct StartRecordingIntent: AppIntent {
  static var title: LocalizedStringResource = "Start recording"
  static var description = IntentDescription("Opens Life In Order and starts a recording.")
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(recordURL))
  }
}

struct RecordControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "RecordControl") {
      ControlWidgetButton(action: StartRecordingIntent()) {
        Label("Record", systemImage: "headphones")
      }
    }
    .displayName("Record")
    .description("Start a recording in Life In Order.")
  }
}

@main
struct RecordWidgets: WidgetBundle {
  var body: some Widget {
    RecordLockWidget()
    RecordHomeWidget()
    RecordControl()
  }
}
