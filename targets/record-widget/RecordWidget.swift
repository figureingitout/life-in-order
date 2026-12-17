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

// The Lock Screen widget: a round mic button, or a small "Record" bar.
struct RecordLockView: View {
  @Environment(\.widgetFamily) var family

  var body: some View {
    Group {
      if family == .accessoryRectangular {
        HStack(spacing: 6) {
          Image(systemName: "mic.fill")
          Text("Record").font(.headline)
        }
      } else {
        ZStack {
          AccessoryWidgetBackground()
          Image(systemName: "mic.fill").font(.title2)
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
        Label("Record", systemImage: "mic.fill")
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
    RecordControl()
  }
}
