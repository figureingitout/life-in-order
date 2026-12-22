import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

// Opening this link opens Life In Order and starts a recording.
let recordURL = URL(string: "lifeinorder://record")!

// Apple does not let apps start the microphone while they are closed, so the Record buttons
// open the app, which starts recording at once. It keeps recording after the phone is locked.
struct OpenRecordIntent: AppIntent {
  static var title: LocalizedStringResource = "Record"
  static var description = IntentDescription("Opens Life In Order and starts a recording.")
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult & OpensIntent {
    .result(opensIntent: OpenURLIntent(recordURL))
  }
}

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
// Tapping it opens the app, which starts recording at once.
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
    Group {
      VStack(spacing: 10) {
      ZStack {
        Circle().stroke(appGreen, lineWidth: 2.5).frame(width: 64, height: 64)
        Image(systemName: "headphones").font(.system(size: 28, weight: .semibold)).foregroundStyle(appGray)
      }
      Text("Record").font(.system(size: 15, weight: .semibold)).foregroundStyle(appGreen)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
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

// The Control Center / Lock Screen control: opens the app, which starts recording at once.
struct RecordControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "RecordControl") {
      ControlWidgetButton(action: OpenRecordIntent()) {
        Label("Record", systemImage: "headphones")
      }
    }
    .displayName("Record")
    .description("Start a recording in Life In Order.")
  }
}

// While recording: the time and a Stop button on the Lock Screen and in the Dynamic Island.
struct RecordingLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RecordingAttributes.self) { context in
      HStack(spacing: 12) {
        Image(systemName: "headphones").font(.title2).foregroundStyle(appGreen)
        VStack(alignment: .leading, spacing: 2) {
          Text("Recording").font(.headline).foregroundStyle(.white)
          Text(timerInterval: context.state.started...Date.distantFuture, countsDown: false)
            .font(.subheadline.monospacedDigit()).foregroundStyle(appGray)
        }
        Spacer()
        Button(intent: StopRecordingIntent()) {
          Label("Stop", systemImage: "stop.fill").font(.headline)
        }
        .tint(.red)
      }
      .padding(16)
      .activityBackgroundTint(appCard)
      .activitySystemActionForegroundColor(appGreen)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "headphones").font(.title2).foregroundStyle(appGreen)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(timerInterval: context.state.started...Date.distantFuture, countsDown: false)
            .font(.title3.monospacedDigit()).frame(maxWidth: 90)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Button(intent: StopRecordingIntent()) {
            Label("Stop recording", systemImage: "stop.fill")
          }
          .tint(.red)
        }
      } compactLeading: {
        Image(systemName: "headphones").foregroundStyle(appGreen)
      } compactTrailing: {
        Text(timerInterval: context.state.started...Date.distantFuture, countsDown: false)
          .monospacedDigit().frame(maxWidth: 48)
      } minimal: {
        Image(systemName: "waveform").foregroundStyle(appGreen)
      }
    }
  }
}

@main
struct RecordWidgets: WidgetBundle {
  var body: some Widget {
    RecordLockWidget()
    RecordHomeWidget()
    RecordControl()
    RecordingLiveActivity()
  }
}
