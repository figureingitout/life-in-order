// Record without opening the app (iOS 18).
// This file is built into both the app and the widget (the _shared folder), which Apple needs so that
// the Record buttons run in the app, in the background, instead of in the widget.

import ActivityKit
import AppIntents
import AVFoundation
import Foundation

// What the Lock Screen / Dynamic Island shows while recording.
@available(iOS 18.0, *)
struct RecordingAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var started: Date
  }
  var title: String
}

@available(iOS 18.0, *)
struct RecordMicError: Error, CustomLocalizedStringResourceConvertible {
  var localizedStringResource: LocalizedStringResource {
    "Could not start recording. Open Life In Order once and allow the microphone."
  }
}

// Records to the app's Documents/widget-recordings folder. While recording the file ends in
// ".recording.m4a". When stopped it is renamed to "rec-<start>-<seconds>.m4a", and the app
// uploads and processes it the next time it opens.
@available(iOS 18.0, *)
enum RecordEngine {
  nonisolated(unsafe) static var recorder: AVAudioRecorder?
  nonisolated(unsafe) static var fileURL: URL?
  nonisolated(unsafe) static var started: Date?

  static var folder: URL {
    let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let dir = docs.appendingPathComponent("widget-recordings", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  static var isRecording: Bool { recorder?.isRecording == true }

  static func start() async throws {
    if isRecording { return }
    let now = Date()

    // Apple asks for the Live Activity to be started along with the recording.
    if ActivityAuthorizationInfo().areActivitiesEnabled {
      let attrs = RecordingAttributes(title: "Life In Order")
      let content = ActivityContent(state: RecordingAttributes.ContentState(started: now), staleDate: nil)
      _ = try? Activity<RecordingAttributes>.request(attributes: attrs, content: content)
    }

    let session = AVAudioSession.sharedInstance()
    let url = folder.appendingPathComponent("rec-\(Int(now.timeIntervalSince1970)).recording.m4a")
    let settings: [String: Any] = [
      AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
      AVSampleRateKey: 22050,
      AVNumberOfChannelsKey: 1,
      AVEncoderAudioQualityKey: AVAudioQuality.medium.rawValue,
    ]
    do {
      try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .mixWithOthers])
      try session.setActive(true)
      let r = try AVAudioRecorder(url: url, settings: settings)
      guard r.record() else { throw RecordMicError() }
      recorder = r
      fileURL = url
      started = now
    } catch {
      await endActivities()
      throw RecordMicError()
    }
  }

  static func stop() async {
    if let r = recorder {
      let secs = Int(r.currentTime.rounded())
      r.stop()
      if let url = fileURL, let begin = started {
        let done = folder.appendingPathComponent("rec-\(Int(begin.timeIntervalSince1970))-\(secs).m4a")
        try? FileManager.default.moveItem(at: url, to: done)
      }
    }
    recorder = nil
    fileURL = nil
    started = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    await endActivities()
  }

  static func endActivities() async {
    for a in Activity<RecordingAttributes>.activities {
      await a.end(nil, dismissalPolicy: .immediate)
    }
  }
}

// The Record button on the Home Screen, Lock Screen and Control Center.
@available(iOS 18.0, *)
struct StartRecordingIntent: AudioRecordingIntent {
  static let title: LocalizedStringResource = "Start recording"
  static let description = IntentDescription("Starts a recording in Life In Order without opening the app.")

  func perform() async throws -> some IntentResult {
    try await RecordEngine.start()
    return .result()
  }
}

// The Stop button on the Lock Screen and in the Dynamic Island.
@available(iOS 18.0, *)
struct StopRecordingIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "Stop recording"
  static let description = IntentDescription("Stops the Life In Order recording. The app processes it the next time it opens.")

  func perform() async throws -> some IntentResult {
    await RecordEngine.stop()
    return .result()
  }
}
