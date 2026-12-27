import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';

export const CHANGELOG = [
  { v: 'v1.0.17', d: 'Dec 27, 2026', items: [
    'Appointments can be any length. Pick the end time directly, and "5am to 4pm" makes an 11-hour item.',
    'Swipe from the left edge to go back from a note, a recording, a Team job or a Matrix box.',
    'Family: link with family members in Settings > Family. Their plans show on your Day in their own color, with Me / Everyone / each person to choose whose day you see. Each of you picks what the other can see.',
    'Spots things you added twice and asks: Merge, Keep both, or Delete one.',
    'This week now works on any day you look at.',
    'Photos: the menu and Delete work again, and the app no longer freezes after it.',
    'Notes feel smoother: no redraws while typing or scrolling, and closing is instant.',
  ] },
  { v: 'v1.0.16', d: 'Dec 22, 2026', items: [
    'New app icon: three blue arrows pointing up.',
  ] },
  { v: 'v1.0.15', d: 'Dec 22, 2026', items: [
    'New accounts get a short setup: what you will use the app for (personal, work or both), one try of the AI that turns what you type into a task or appointment, and an offer of the guide.',
    'A one-minute guide to the app: the bar, the camera, recording, the Matrix and press-and-hold. Skip it any time. See it again in Settings > Getting started > How to use Life In Order. If you already use the app, a small banner offers it once.',
    'Settings > Getting started: hide pages and tabs you do not use (Notes, Reminders, Team, Matrix, Report, Audio). Picking Personal hides Team. Day, Today and Settings always stay.',
    'Empty pages now say what they are for, with a button to start: Day, Notes, Audio, Matrix and Report.',
    'Morning summary: turn it on in Settings > Reminders and pick a time. Each morning a banner shows your top three things for the day.',
    'Settings > Privacy policy now opens the privacy page on the web.',
  ] },
  { v: 'v1.0.14', d: 'Dec 22, 2026', items: [
    'AI bar: every request now has a time limit, so the bar never stays stuck on "Working on it". If it fails, it tries once more by itself.',
    'If the AI still cannot answer, what you typed stays on screen with a Try again button. Ask AI has a Try again button too.',
    'The sign-in is refreshed when you come back to the app, so the first AI request after a while no longer fails.',
    'Ask AI: after you approve a suggestion, a plan or a routine, an Undo button puts it back the way it was.',
    'Notes: tap Draw to draw right on the note, over the text too. Pick a color, use the eraser or Undo, and tap Done to type again. The drawing moves with the text when you scroll. Older sketches still show under the text.',
    'Notes: "Make tasks from note" in the three dots. The AI finds the tasks in the note with their due dates (like "by 12/28"). Untick any you do not want, then add them. Undo takes them back out.',
    'Checklists, bullets and numbers: Return now starts a new line even when the iPhone keyboard sends its own text right after.',
    'The version at the top and in Settings is now the same as TestFlight, for example 1.0.12 (8). An update shows on its own line in Settings, and newer entries in Version history are marked "update".',
  ] },
  { v: 'v1.0.13', d: 'Dec 22, 2026', items: [
    'Day: long appointments like a work shift (3 hours or more) now show as a blue band down the side of the time slots, from their start to their end, instead of one card in the first half hour.',
    'The time slots beside the band stay free, so you can tap + to add work tasks during the shift. Tap the shift name at the top of the band to open it.',
    'If the same long appointment was added twice, it shows once.', 'The hours bar counts a shift once. Tasks you add during the shift are not counted again or shown as overlaps.',
  ] },
  { v: 'v1.0.12', d: 'Dec 22, 2026', items: [
    'Record widgets (Lock Screen, Home Screen and Control Center): one tap opens Life In Order and starts recording straight away. You can then lock your phone and it keeps recording. Apple does not let apps start the microphone while they are closed, so the app has to open for a moment.',
    'Photos are made smaller (about 1600 pixels on the long side) before they are saved or sent to the AI, so the AI reads them faster and they upload quicker.',
  ] },
  { v: 'v1.0.11', d: 'Dec 22, 2026', items: [
    'Audio: Save transcript, in the three dots of a recording or of an open transcript. It makes a text file you can save to Files, or send by Messages, Mail or AirDrop.',
  ] },
  { v: 'v1.0.10', d: 'Dec 22, 2026', items: [
    'Audio: a search box above your recordings finds words in titles, summaries and the full transcripts.',
    'Inside a transcript, Find shows only the parts that say those words, with the words highlighted. Play still works on each part. Clear the box to see it all again.',
  ] },
  { v: 'v1.0.9', d: 'Dec 22, 2026', items: [
    'Matrix: once something in Schedule has a date, it leaves the Schedule box and shows on that day instead. Open the box to see them under Scheduled.',
  ] },
  { v: 'v1.0.8', d: 'Dec 22, 2026', items: [
    'AI bar: the camera now stays in the bar while you type. Type your question, tap the camera, and the photo goes with that question.',
    'AI bar: tapping the camera asks Take a photo, Choose from library, or See my photos.',
  ] },
  { v: 'v1.0.7', d: 'Dec 22, 2026', items: [
    'Notes: pressing Return on a checklist line now always starts a new check below it, even when the iPhone keyboard fixes a word or adds a space at the same moment. Return on an empty check ends the list.',
  ] },
  { v: 'v1.0.6', d: 'Dec 22, 2026', items: [
    'Team: a job can hold as many items as you like again. After the first photo, the next photo could get stuck and never open the markup screen. It now always opens.',
    'Team: every item has three dots on the right to mark it, share it or delete it. Holding the item still works too.',
    'Team: + Without photo adds an item by typing only.',
    'Team: the Running list is always at the top, for quick things that are not part of a job. + New list starts a named list (a job without an address).',
  ] },
  { v: 'v1.0.5', d: 'Dec 22, 2026', items: [
    'Every speaker in a transcript gets their own color. There are now 12 clearly different colors, given out in the order people first speak, so two people no longer share one.',
  ] },
  { v: 'v1.0.4', d: 'Dec 17, 2026', items: [
    'Updates arrive faster. When a new version is ready, the app now says so with a Restart button, so you no longer have to close and reopen it twice.',
    'Settings > Version also shows the date of the update you are on.',
  ] },
  { v: 'v1.0.3', d: 'Dec 17, 2026', items: [
    'If the photo markup screen or the after-photo choice ever breaks, you now see "Something went wrong" with a Close button instead of the app closing, and the problem is noted so it can be fixed.',
  ] },
  { v: 'v1.0.2', d: 'Dec 17, 2026', items: [
    'Steadier camera. After you take a picture, marking it up and the Ask AI / Just save choice now open in one screen instead of two pop-ups in a row, and they wait for the camera to fully close first. Opening one pop-up while another was closing could freeze the app.',
    'The Team page walk-through waits the same way after each photo.',
    'If the camera still has trouble, the app now notes which step it reached (no photo content), so the cause can be found.',
  ] },
  { v: 'v1.0.1', d: 'Dec 17, 2026', items: [
    'Version numbers now match Apple. The app was 1.0 in TestFlight, so this is version 1.0.1, and each change from now on goes up by one (1.0.2, 1.0.3, and so on). Settings > Version also shows the build number Apple shows.',
    'Earlier versions (v0.0.1 to v0.0.174) are kept below under Earlier development.',
  ] },
  { v: 'v0.0.174', d: 'Dec 16, 2026', items: [
    'Record without opening the app (needs the next iPhone build). Tap the Record widget on the Home Screen or Lock Screen, or the Record button in Control Center, and recording starts in the background. The time and a Stop button show on the Lock Screen and in the Dynamic Island.',
    'Recordings made that way are uploaded and processed the next time you open the app, just like ones made in the app.',
  ] },
  { v: 'v0.0.173', d: 'Dec 16, 2026', items: [
    'The Record buttons on the Lock Screen and in Control Center now use the same headphones icon as the app.',
    'New Home Screen Record widget, styled like the app: the headphones button on a dark card with the green ring. Tapping it opens the app and starts recording. (Comes with the next iPhone build.)',
  ] },
  { v: 'v0.0.172', d: 'Dec 16, 2026', items: [
    'A single touch no longer stops a recording. To stop, hold the headphones button or tap it twice quickly. One tap while recording just opens Audio.',
    'On the Audio page, Stop and process works the same way: hold it (the bar fills up) or tap it twice. One tap shows a reminder.',
  ] },
  { v: 'v0.0.171', d: 'Dec 16, 2026', items: [
    'The Team page is now a punch list. Make a job (name, address, client), then tap + Add item: take a photo, mark it up, and fill in where, who, priority, due date and status. Save + next item goes straight to the next photo.',
    'Each job shows counts for Open, In progress, Done and Verified. Tap a count to show just those, or filter by person or place. Tap an item\'s status to move it along.',
    'Share report makes a PDF of the job: a cover with the address and client, totals, items grouped by location with their photos, and a signature line. You can also share just one person\'s items or only the unfinished ones.',
    'AI steps are still there as an optional button on each item. Older Team items show under Not in a job.',
  ] },
  { v: 'v0.0.170', d: 'Dec 16, 2026', items: [
    'The Lock Screen and Control Center Record button is back on for the next iPhone build.',
  ] },
  { v: 'v0.0.169', d: 'Dec 16, 2026', items: [
    'The Lock Screen Record button is switched off for this iPhone build, so it can be built without an Apple sign-in. It comes back in a later build. The lifeinorder://record link still works.',
  ] },
  { v: 'v0.0.168', d: 'Dec 16, 2026', items: [
    'Set up for the next iPhone build: the app now knows your Apple team, so the Record widget can be built with it.',
  ] },
  { v: 'v0.0.167', d: 'Dec 16, 2026', items: [
    'Start a recording from anywhere with the link lifeinorder://record. It opens Audio and starts recording. You can use it in a Shortcut or on the Action button.',
    'Ready for the next iPhone build: a Record button for the Lock Screen (round or wide) and for Control Center (iOS 18). Tapping it opens the app and starts recording.',
  ] },
  { v: 'v0.0.166', d: 'Dec 16, 2026', items: [
    'New app icon: two blue arrows pointing up. It shows on your home screen from the next iPhone build, and on the start-up screen too.',
  ] },
  { v: 'v0.0.165', d: 'Dec 16, 2026', items: [
    'The matrix has its own page now, after Team: Day, Notes, Reminders, Team, Matrix. It shows Do now, Schedule, Delegate / limit and Reconsider with the first few tasks in each. Tap a box to see all of it.',
    'The matrix is no longer at the top of Notes and Audio, so those pages are cleaner.',
    'Press and hold a task and start dragging: the matrix fades in near your thumb. Drop the task on a box to move it there. Undo is on the message that shows.',
  ] },
  { v: 'v0.0.164', d: 'Dec 16, 2026', items: [
    'Fixed: the Today tab could go blank on the Day page when switching tabs or swiping quickly. Audio is no longer hidden inside the row of pages, so the pages never have to jump to it and back. Going to Audio and back now leaves Day exactly where it was.',
    'Page slides are now worked out the same way the screen is drawn, so a redraw in the middle of a slide can no longer leave the pages part way across. If they ever do end up off a page, they snap back.',
  ] },
  { v: 'v0.0.163', d: 'Dec 16, 2026', items: [
    'Mark up: press and hold anything you drew (a line, arrow, circle, box, pen drawing or text) until it lifts, then drag it to move it. Undo puts it back.',
    'Press and hold and let go without dragging to get Delete, Copy or Keep. Holding on an empty part of the photo no longer leaves a dot.',
  ] },
  { v: 'v0.0.162', d: 'Dec 16, 2026', items: [
    'Neater drawings: draw a line, circle, box or arrow with the Pen and keep your finger still for half a second at the end. It snaps into a clean shape, like on iPhone Markup. You can keep dragging to adjust a line or arrow.',
    'Neaten button on the markup screen: tidies everything you drew with the Pen at once. Clear shapes become clean lines, arrows, circles and boxes, the rest gets smoother, and labels that start nearly in line are lined up. Undo puts it back.',
    'After you take a picture with the camera, it opens straight into Mark up. Tap Done when you are finished, or Skip, then pick Ask AI or Just save.',
    'The camera now sits inside the bar, at the right end of "Ask or add anything".',
  ] },
  { v: 'v0.0.161', d: 'Dec 16, 2026', items: [
    'Arrange the bottom tabs yourself: press and hold Settings, then move Report, Audio, Today and Settings up or down. It changes right away and is saved on your phone. Reset to default puts them back. Also in Settings > Arrange bottom tabs.',
  ] },
  { v: 'v0.0.160', d: 'Dec 16, 2026', items: [
    'Camera in the bar: tap the camera next to "Ask or add anything" to take a picture, then pick Ask AI (the AI reads it and suggests tasks) or Just save. You can add a note or a question first.',
    'See your photos: press and hold the camera, or tap it twice quickly. Mark up and everything else works there as before.',
    'Photos is no longer a page at the top. The pages are now Day, Notes, Reminders and Team.',
  ] },
  { v: 'v0.0.159', d: 'Dec 16, 2026', items: [
    'Team: one Share button instead of two. It makes a PDF and opens the share sheet. If the PDF cannot be made, it shares the text instead.',
    'Audio page: Upload audio and Import transcript are now one Upload / Import button, with Audio file, Call transcript file and Paste transcript.',
  ] },
  { v: 'v0.0.158', d: 'Dec 16, 2026', items: [
    'Mark up photos: draw on a photo with Pen, Line, Arrow, Circle, Box and Text, in red, yellow, white or black, thin or thick, with Undo and Clear. Tap Mark up under a photo on the Photos page or under a Team item photo (or tap the Team photo itself). Done saves the marked-up picture; the original is kept.',
    'Text on photos: pick Text, tap where the words go and type. Drag a label to move it, tap it to change or delete it. Labels have an outline so they read on any background.',
    'Press and hold any mark or label on a photo to delete it.',
    'Team: press and hold a work item for Mark done, Share PDF or Delete. Removing a photo from a Team item can now be undone.',
  ] },
  { v: 'v0.0.157', d: 'Dec 16, 2026', items: [
    'Team: share as a PDF. Tap Share PDF at the top of the Team page for the whole open list, or Share PDF on one work item. It makes a clean page with the title, who it is for, the due date, the details, the steps as a checklist and the photos, then opens the share sheet for Messages, Mail, AirDrop or Files. The plain-text Share is still there.',
  ] },
  { v: 'v0.0.156', d: 'Dec 16, 2026', items: [
    'Fixed a blank screen when tapping the bottom tabs back and forth quickly. The pages now always line up with the tab you are on, even if you tap again before the last switch finishes.',
    'Tapping Audio, another tab, then Audio again quickly no longer counts as a double tap, so it does not start a recording by accident. Double tap on Audio itself still records.',
    'The Audio tab now has headphones instead of speech bubbles.',
  ] },
  { v: 'v0.0.155', d: 'Dec 16, 2026', items: [
    'Bottom bar order is now Report, Audio, Today, Settings.',
  ] },
  { v: 'v0.0.154', d: 'Dec 16, 2026', items: [
    'The Audio tab at the bottom now has speech bubbles instead of a microphone. Double tap still starts a recording.',
  ] },
  { v: 'v0.0.153', d: 'Dec 16, 2026', items: [
    'Audio is no longer a swipe page. Pulling past Team no longer shows a glimpse of Audio, and going between the Audio tab and the top pages switches straight over instead of sliding past the other pages.',
  ] },
  { v: 'v0.0.152', d: 'Dec 16, 2026', items: [
    'Import transcript: on the Audio page, bring in a transcript from a Zoom, Teams or Google Meet call. Pick the .vtt, .srt or .txt file the call app saves, or paste the text. Each person\'s name is kept, and the AI writes the title, summary and suggested tasks like it does for recordings.',
    'Imported transcripts show "Imported" under their name, and have no play buttons since there is no audio.',
  ] },
  { v: 'v0.0.151', d: 'Dec 16, 2026', items: [
    'Who\'s on the call: on the Audio page, add the names of the people on a call before or while you record. If an appointment with "with ..." in its name (like "Call with Baker") or a client is happening now, its names fill in by themselves. The AI uses the names in the transcript instead of Speaker 1, Speaker 2.',
    'If a speaker still shows as Speaker 1, open the transcript and tap the right name under it to fix it everywhere in one tap. You can also add or change the names there for the next Redo.',
    'Tip for video calls: put the call on speaker, or set the phone near the computer, so everyone is heard.',
  ] },
  { v: 'v0.0.150', d: 'Dec 16, 2026', items: [
    'Admin report (only for the app owner): Report > Admin shows app health and errors, which versions are in use, active days, every feature ranked by how much it is used, features nobody used, screens, AI requests and limit hits, what was made, and the latest feedback. Pick 7, 30 or 90 days.',
    'The app now counts which screens and features are used, and any errors, to guide updates. Only names like "Add a task" are counted, never what you write. It is not shared and not used for ads.',
    'If a screen ever crashes, you now see a Try again button instead of a blank app.',
  ] },
  { v: 'v0.0.149', d: 'Dec 16, 2026', items: [
    'Recently deleted: in Settings, under Your data. Deleted tasks, appointments, notes, recordings, photos and Team items stay there for 30 days. Tap Restore to bring one back, or Delete now to remove it for good. After 30 days they are removed for good on their own.',
    'Audio tab: tap it to open Audio. Tap it twice quickly to start recording right away from any screen. Tap it again to stop. Holding it still starts a recording too.',
  ] },
  { v: 'v0.0.148', d: 'Dec 16, 2026', items: [
    'Audio moved to the bottom bar: Settings, Audio, Today, Report. Tap Audio to see your recordings. Hold it to start recording right away from any screen, and tap it again to stop. It turns green with a dot while recording.',
    'Audio is no longer in the row at the top of Today. That row is now Day, Notes, Photos, Reminders and Team.',
    'Team is its own page now, with a + New work item button at the top. The Team list button in the Delegate box and "for the team:" in the bar open it too.',
  ] },
  { v: 'v0.0.147', d: 'Dec 16, 2026', items: [
    'Play a whole recording: open a recording and use the player at the top. Drag or tap the bar to move around, skip back 15 seconds or ahead 30, and change the speed (1x, 1.5x, 2x).',
    'It keeps playing when you lock the phone or switch apps, and shows on the lock screen. (Playing with the screen locked needs the next build of the app; in Expo Go it may pause.)',
    'While the whole recording plays, tap Play on any line of the transcript to jump to that spot.',
  ] },
  { v: 'v0.0.146', d: 'Dec 16, 2026', items: [
    'Undo for deletes: deleting a recording, photo, Team list item or reminder now shows an Undo button for 8 seconds. Nothing is removed for good until it goes away.',
    'Tasks, appointments and notes keep their Undo button too, and it now stays up for 8 seconds.',
  ] },
  { v: 'v0.0.145', d: 'Dec 16, 2026', items: [
    'Find lost recordings: on the Audio page, under your recordings. It lists audio still saved on your phone that is not in your recordings list, such as one you deleted. Play it to check, then tap Restore to put it back and have the AI write it up again.',
  ] },
  { v: 'v0.0.144', d: 'Dec 16, 2026', items: [
    'The bottom bar is now Settings, Record, Today, Report. Record is a normal gray icon like the others.',
    'While recording, the microphone turns green and shows a small dot. Tap to start or stop, and tap twice quickly to open Audio, as before.',
  ] },
  { v: 'v0.0.143', d: 'Dec 16, 2026', items: [
    'New reminder button at the top of the Reminders page. Say what it is, pick the day and time, and choose Once, Daily, Weekdays or Weekly. Turn on Ring as an alarm if you want an alarm instead of a banner.',
    'Tap one of your own reminders or alarms in the list to change it. Remove takes it away.',
    'AI usage in Settings now counts recordings and photos too.',
  ] },
  { v: 'v0.0.142', d: 'Dec 16, 2026', items: [
    'New bottom bar for your right thumb: Settings, Report, Today, then a bigger Record button at the far right.',
    'Record works the same: tap to start or stop, tap twice quickly to open Audio, and it changes color while recording. The day arrows stay at the right end of the bar, just above it.',
  ] },
  { v: 'v0.0.141', d: 'Dec 16, 2026', items: [
    'Reminders is now a page next to Day, Notes, Audio and Photos. Tap Reminders at the top, or slide over to it from Photos.',
    'The bell at the top of Today is gone. The Reminders page shows the same list: what is coming up now at the top, a switch for each reminder, tap one to change its timing, and your alarms with Remove.',
    'Settings > Reminders > Upcoming reminders and alarms opens this page.',
  ] },
  { v: 'v0.0.140', d: 'Dec 16, 2026', items: [
    'Settings > AI now shows AI usage today: how many AI requests the app made, by feature, and whether Google said the limit was reached.',
    'Google doesn\'t tell apps how much is left, so this shows what Life In Order used. It also says when the free limit resets on your clock, and links to your limits at Google AI Studio.',
  ] },
  { v: 'v0.0.139', d: 'Dec 16, 2026', items: [
    'Team list. Open the Delegate / limit box and tap Team list, or type "for the team: fix the back fence" in the bar.',
    'Each item has what needs doing, your notes, who is doing it, a due day and photos. Take a photo or choose one.',
    'Make it clear: the AI turns your writing and photos into short numbered steps. Share sends it all, steps and photo links, by text message or anything else on your phone.',
    'Team items are saved to your account, so they stay when you change phones.',
  ] },
  { v: 'v0.0.138', d: 'Dec 16, 2026', items: [
    'Reminders has its own place. Tap the bell at the top of Today, next to the date. A number on the bell shows what is coming up right now.',
    'It lists everything coming up this week in time order, with what is happening now at the top. Turn a reminder off or on with its switch, or tap it to choose when it reminds you.',
    'Your alarms are in this list too, with Remove. The Alarms list in Settings moved here. Settings > Reminders has a link to it.',
  ] },
  { v: 'v0.0.137', d: 'Dec 16, 2026', items: [
    'Reminders before things start. Every appointment and every task with a time sends a banner with a sound 15 minutes before it starts. If you set a getting-ready time, you also get a "Time to get ready" reminder then.',
    'Settings > Reminders lets you turn them on or off, pick how early they come (5, 10, 15, 30 or 60 minutes) and turn the sound off.',
    'Hold a task or appointment and pick Remind me to choose a different time just for it, or no reminder. Items with an alarm get the alarm instead of a reminder.',
    'The first time, the app explains reminders before your iPhone asks to allow notifications. Moving, finishing or deleting an item updates its reminder.',
  ] },
  { v: 'v0.0.136', d: 'Dec 16, 2026', items: [
    'Alarms. Hold a task or appointment that has a time and pick Set an alarm. Or type in the bar, like "alarm 6 AM tomorrow", "wake me up at 5:30" or "set an alarm for 7 to take meds".',
    'On iOS 26 or later, with the next build of the app, these are real iPhone alarms. They ring like the Clock app, even on silent or in a Focus. Until then, and in Expo Go, they come as reminders.',
    'Your alarms are listed in Settings, under Alarms, where you can remove them. Hold the item again to remove its alarm. If you move or finish the item, its alarm moves or goes away too.',
  ] },
  { v: 'v0.0.135', d: 'Dec 16, 2026', items: [
    'You can now set your work hours by typing them in the bar, like "I work Monday to Friday 8 to 5" or "I am off this Friday". It shows what it set, with Undo.',
    'The AI that sorts what you type and answers questions now uses a stronger Google model, so it should understand you better.',
  ] },
  { v: 'v0.0.134', d: 'Dec 16, 2026', items: [
    'Work hours. Turn them on in Settings, under Work, and set the times for each weekday. Monday to Friday, 8 AM to 5 PM, is filled in to start.',
    'Each day shows your work hours as a light blue band behind the hours. You can still put tasks and appointments in it.',
    'Above the hours, tap Work to change the hours for that one day, take the day off, or work on a day you usually have off.',
  ] },
  { v: 'v0.0.133', d: 'Dec 16, 2026', items: [
    'Calendar is now part of Today. Tap the day at the top (Today, and the date) to see the whole month, then tap a day to open it.',
    'The Calendar button at the bottom is gone. The bottom bar is now Settings, Record, Today and Report.',
    'While you look at another day, what you type in the bar goes on that day, unless you name a day yourself.',
    'Tapping + on an hour of another day adds the appointment on that day, and a new task time starts on that day too.',
  ] },
  { v: 'v0.0.132', d: 'Dec 16, 2026', items: [
    'One bar for everything. The Add, Search, Ask AI and Feedback tabs are gone: type what you want and tap Send.',
    'It works out what you mean: a task, an appointment, a note, a search, a question, or feedback about the app.',
    'A line above the bar says what it did. Tasks, appointments, notes and lists have Undo. Feedback has Make it a task, in case it guessed wrong.',
    'New: start with "note:" or "take a note" to save a note from the bar.',
    'You can also type something to add while you are reading an answer from the AI.',
  ] },
  { v: 'v0.0.131', d: 'Dec 16, 2026', items: [
    'Slide to delete is gone, so sliding always turns the page.',
    'Hold a task, appointment, note, recording or photo to open its menu, with Delete, Edit, Pin and more.',
    'Notes, recordings and photos show three dots on every row. They open the same menu.',
    'Hold a note and move your finger to drag it to a box, as before. Keep still to get the menu.',
    'Fixed: the hours in Calendar open at the current time again.',
  ] },
  { v: 'v0.0.130', d: 'Dec 16, 2026', items: [
    'Sliding to the next page works on top of notes, tasks and recordings too. Delete no longer gets in the way.',
    'To delete by sliding on Today: rest your finger on the item for a brief moment, then slide left. Pin on notes works the same way, sliding right. The three dots inside a recording are unchanged.',
    'On Calendar, sliding to delete works right away, as before.',
  ] },
  { v: 'v0.0.129', d: 'Dec 16, 2026', items: [
    'Sliding between Day, Notes, Audio and Photos is smoother. The next page moves in right beside the one you are on and follows your finger, with no blank gap.',
    'A short, quick flick is enough to turn the page. Sliding back before you let go cancels it.',
    'The title and the Day, Notes, Audio, Photos buttons stay still, and the green button slides along with the page.',
    'Each page keeps its place when you leave it and come back.',
  ] },
  { v: 'v0.0.128', d: 'Dec 16, 2026', items: [
    'Email support is in Settings, under About. The address is in the privacy policy too.',
  ] },
  { v: 'v0.0.127', d: 'Dec 16, 2026', items: [
    'Getting ready for the App Store. The app asks once before anything is sent to Google\'s AI, and says what is sent. Use AI in Settings turns it on or off.',
    'Delete account is in Settings, under Sign out. It starts working once the server part is switched on.',
    'Settings has an About section with the privacy policy. It is also on the sign-in screen.',
    'New app icon and opening screen: your four boxes. They show up in the next full build of the app.',
    'Signing out clears your items from the screen, and the Siri key can be removed.',
  ] },
  { v: 'v0.0.126', d: 'Dec 16, 2026', items: [
    'New dark colors: Graphite, a lighter dark gray with no blue. The four box colors and the speaker colors are the same.',
    'Small gray text and red text are easier to read. Light mode has not changed.',
  ] },
  { v: 'v0.0.125', d: 'Dec 16, 2026', items: [
    'The word Record is gone from under the record button.',
  ] },
  { v: 'v0.0.124', d: 'Dec 16, 2026', items: [
    'Notes now work much more like Apple Notes. Each note opens on its own full screen, with nothing around the words. The first line is the title, and it saves by itself.',
    'The list shows a bold title, the date and the next line, grouped by Pinned, Today, Yesterday, Previous 7 days and so on.',
    'Slide a note left to delete it, with Undo. Slide it right to pin it to the top. Pins are kept on this phone.',
    'New checklists: tap the circle to check a line off. Bullets, numbers, sketch and Make task sit in one small bar at the bottom.',
    'Search is at the top of your notes, and folders have their own page.',
    'Hold a note and drag it to put it in one of the four boxes.',
    'Opening a note without changing it no longer moves it to the top. Notes found in Search now open right away.',
  ] },
  { v: 'v0.0.123', d: 'Dec 16, 2026', items: [
    'Slide a recording to the left to delete it. It still asks first, and the three dots are still there.',
    'Sliding one row open now closes any other row that was open.',
  ] },
  { v: 'v0.0.122', d: 'Dec 16, 2026', items: [
    'The timer is gone from the Record button. It shows only on the Audio page. The swapped colors still tell you it is recording.',
  ] },
  { v: 'v0.0.121', d: 'Dec 16, 2026', items: [
    'Report has an Advanced screen. Tap Advanced at the top for an in-depth report of the last week, month, quarter or year.',
    'It shows added and finished tasks, how long they take, what is late, your boxes, Work and Personal, your busiest times, appointments, hours booked, and what you captured.',
    'The simple report is still there, just as it was.',
  ] },
  { v: 'v0.0.120', d: 'Dec 16, 2026', items: [
    'While recording, the Record button swaps its colors (a green ring and green microphone) instead of turning red. The timer under it is green too.',
  ] },
  { v: 'v0.0.119', d: 'Dec 16, 2026', items: [
    'Double tap the Record button on any screen to open Audio. It does not start or stop a recording.',
    'One tap still starts or stops recording, after a very short wait to see if you tap again.',
  ] },
  { v: 'v0.0.118', d: 'Dec 16, 2026', items: [
    'Your matrix is back on Notes and Audio: Do now, Schedule, Delegate and Reconsider together, at the small size it was before.',
    'When you open a task, you pick its box on a small version of the same matrix.',
  ] },
  { v: 'v0.0.117', d: 'Dec 16, 2026', items: [
    'The Add button inside Do now is green. Red is only for deleting.',
    'Suggestions under a recording sit closer together.',
  ] },
  { v: 'v0.0.116', d: 'Dec 16, 2026', items: [
    'Audio and Photos open with one short line.',
    'The photo form opens when you tap Add photo.',
    'Make secret, Read again and Delete for a photo are under the "..." button.',
  ] },
  { v: 'v0.0.115', d: 'Dec 16, 2026', items: [
    'Report is shorter: three numbers, one chart and what you finished recently.',
    'Show more has your streak and the counts by box, work and personal.',
    'The old Routines section is gone.',
  ] },
  { v: 'v0.0.114', d: 'Dec 16, 2026', items: [
    'Settings is now short rows with iPhone-style switches.',
    'Phone calendar, Siri and the Gemini key open when you tap them.',
  ] },
  { v: 'v0.0.113', d: 'Dec 16, 2026', items: [
    'Cleaner day view: a small drag handle and a round check-off button in place of the big DRAG and Done buttons.',
    'Touching a drag handle without really dragging no longer changes the time.',
  ] },
  { v: 'v0.0.112', d: 'Dec 16, 2026', items: [
    'Far fewer colors. Buttons are green for the main one, red for deleting, and gray for the rest.',
    'The four boxes and the speakers in a recording keep their own colors, so you can still tell them apart.',
    'Inside a box, Back is at the top.',
  ] },
  { v: 'v0.0.111', d: 'Dec 16, 2026', items: [
    'Notes and Audio open on your notes and recordings, with the four boxes shrunk to one slim row.',
    'When you drag something, the boxes grow big at the top so they are easy to hit. The page no longer jumps while you drag.',
    'A tiny nudge on a drag handle no longer drops the item in a box.',
  ] },
  { v: 'v0.0.110', d: 'Dec 16, 2026', items: [
    'Late tasks now have one list: Not finished, at the top of Today. They no longer repeat in Calendar, This week and Notes. They still count in their boxes.',
    'In that list, tap Today to move a task to today, or tap the task for any other day.',
  ] },
  { v: 'v0.0.109', d: 'Dec 16, 2026', items: [
    'Calendar is down to the month and the day you picked. Task and Appointment buttons sit next to the date.',
    'Setting up your phone calendar moved to Settings.',
  ] },
  { v: 'v0.0.108', d: 'Dec 16, 2026', items: [
    'Ask AI is simpler: the answer, one box to type in, and one Ask button. Plan my day, Review and Sort list are small choices under it.',
    'The Gemini key moved to Settings.',
  ] },
  { v: 'v0.0.107', d: 'Dec 16, 2026', items: [
    'Opening a recording now shows just the summary and the suggestions.',
    'The transcript has its own page, with the speakers, playing and picking lines for tasks.',
    'Rename, save audio, redo and delete are under the "..." button.',
  ] },
  { v: 'v0.0.106', d: 'Dec 16, 2026', items: [
    '"+ New note" shows only on your list of notes. It no longer covers the buttons on your tasks.',
  ] },
  { v: 'v0.0.105', d: 'Dec 16, 2026', items: [
    'After you add a task you get one small line, like "Added to Schedule", with Undo and Change. It goes away by itself.',
    'Change opens the task, where you can move it, set a date or pick Work or Personal.',
    'The message after deleting something is one small line too.',
  ] },
  { v: 'v0.0.104', d: 'Dec 16, 2026', items: [
    'Task cards are much simpler: the title, one short line and a round button to check it off.',
    'Tap a task for everything else: date, time, box, Work or Personal, and delete. You can still swipe left to delete.',
    'A task can now have no date. Editing one no longer gives it a date by itself.',
  ] },
  { v: 'v0.0.103', d: 'Dec 16, 2026', items: [
    'The recording warning now shows only once. After you agree, recording starts right away from then on.',
    'To be asked before every recording, turn on Ask every time in Settings, under Recording.',
  ] },
  { v: 'v0.0.102', d: 'Dec 16, 2026', items: [
    'The word Record now lines up with the other tab names.',
  ] },
  { v: 'v0.0.101', d: 'Dec 16, 2026', items: [
    'The bottom tabs are now in this order: Settings, Calendar, Record, Today, Report.',
    'The record button is in the middle of the tabs on every screen. While recording it turns red and shows the time under it.',
    'The day arrows are at the right end of the bar, above the tabs.',
  ] },
  { v: 'v0.0.100', d: 'Dec 16, 2026', items: [
    'Under each Ask AI answer you get the tasks, appointments, notes, recordings or photos it is about. Tap one to go to it.',
  ] },
  { v: 'v0.0.99', d: 'Dec 16, 2026', items: [
    'Ask AI now says clearly what it sends to Google Gemini.',
  ] },
  { v: 'v0.0.98', d: 'Dec 16, 2026', items: [
    'Ask AI can now answer questions about your own tasks, appointments, notes, recordings and photos. It writes the answer in plain words.',
    'Questions typed in the bar go to Ask. Start with "find" or "search" to look something up instead.',
  ] },
  { v: 'v0.0.97', d: 'Dec 16, 2026', items: [
    'The card titles on Today always fit, so "Good afternoon" is no longer cut off.',
  ] },
  { v: 'v0.0.96', d: 'Dec 16, 2026', items: [
    'Feedback is now part of the bar at the bottom: type it, tap Feedback, then Send. It also guesses feedback on its own, for example when you start with "bug:" or "this app".',
  ] },
  { v: 'v0.0.95', d: 'Dec 16, 2026', items: [
    'The top of Today is a middle size now. Good afternoon, This week and Not finished have their titles and a short summary back.',
    'The app name is back at the top, and the title and page buttons are bigger.',
  ] },
  { v: 'v0.0.94', d: 'Dec 16, 2026', items: [
    'The top of Today is about half as tall, so you see more hours at once.',
    'The title and date share one line. Not finished, My day and This week are now small buttons. Tap one to open it, and tap again to close it.',
  ] },
  { v: 'v0.0.93', d: 'Dec 16, 2026', items: [
    'The box at the bottom now shrinks to make room, so the record button always fits on the screen.',
  ] },
  { v: 'v0.0.92', d: 'Dec 16, 2026', items: [
    'The day arrows are side by side next to the record button, easy to reach with your right thumb.',
    'On any other day, a "Back to today" button shows just above them.',
  ] },
  { v: 'v0.0.91', d: 'Dec 16, 2026', items: [
    'Feedback is back: tap Feedback at the top right of any screen.',
  ] },
  { v: 'v0.0.90', d: 'Dec 16, 2026', items: [
    'One bar for everything: type in the box at the bottom to add something, search, or ask the AI. It is on every screen.',
    'It guesses what you want as you type. Tap Add, Search or Ask above the box to change it.',
    'Search understands simple questions, such as "when is my dentist appointment" or "what do I have tomorrow".',
  ] },
  { v: 'v0.0.89', d: 'Dec 16, 2026', items: [
    'If a recording cannot start or save, a message now pops up on whatever screen you are on.',
  ] },
  { v: 'v0.0.88', d: 'Dec 16, 2026', items: [
    'The round record button is now in the bottom right of every screen, including Calendar, Report and Settings.',
  ] },
  { v: 'v0.0.87', d: 'Dec 16, 2026', items: [
    'The day arrows on Today are now at the bottom, just above Quick capture. The button back to today sits between them.',
    'Removed the "+ Add" button from Today. Tap an empty time to add an appointment.',
  ] },
  { v: 'v0.0.86', d: 'Dec 16, 2026', items: [
    'Swiping sideways in Settings, Calendar or Report no longer jumps to Notes. Swiping between pages only works inside Today.',
  ] },
  { v: 'v0.0.85', d: 'Dec 16, 2026', items: [
    'Version history is now at the very bottom of Settings, below Help and Account.',
  ] },
  { v: 'v0.0.84', d: 'Dec 16, 2026', items: [
    'Settings and Report now open at the top instead of the bottom.',
    'A little more space between the Drag and Done buttons.',
  ] },
  { v: 'v0.0.83', d: 'Dec 16, 2026', items: [
    'Behind the scenes: removed old backup and patch files.',
  ] },
  { v: 'v0.0.82', d: 'Dec 16, 2026', items: [
    'Tasks and appointments can have a client or job label, which search can find. This shows up after the one-time database step is done.',
  ] },
  { v: 'v0.0.81', d: 'Dec 16, 2026', items: [
    'Search is at the top of every screen. It looks through tasks, appointments, notes, recordings and photos.',
    'Photos marked as secret never show up in search.',
  ] },
  { v: 'v0.0.80', d: 'Dec 16, 2026', items: [
    'Tasks and appointments can repeat daily, on weekdays, weekly or monthly. This shows up after the one-time database step is done.',
    'Finishing a repeating task adds the next one. Repeating appointments are added ahead of time on the calendar.',
  ] },
  { v: 'v0.0.79', d: 'Dec 16, 2026', items: [
    'Tasks with a set time now remind you 10 minutes before, or earlier if you gave them time to get ready.',
  ] },
  { v: 'v0.0.78', d: 'Dec 16, 2026', items: [
    'Pull down on any page to refresh it.',
    'VoiceOver now reads useful names for arrows, calendar days, boxes and drag handles.',
  ] },
  { v: 'v0.0.77', d: 'Dec 16, 2026', items: [
    'New tab bar at the bottom: Today, Calendar, Report and Settings are always one tap away. It replaces the floating Menu button.',
    'Ask AI is now at the top right of every screen. Feedback and Siri are in Settings.',
  ] },
  { v: 'v0.0.76', d: 'Dec 16, 2026', items: [
    'Calmer Today screen. The day arrows moved up next to the date, and the microphone is now in the capture bar.',
    'Capture appears when you start typing. The microphone now starts and stops with one tap, with no delay.',
  ] },
  { v: 'v0.0.75', d: 'Dec 16, 2026', items: [
    'Buttons have one softer look across the app and dim when you press them, matching the new appointment sheet.',
  ] },
  { v: 'v0.0.74', d: 'Dec 16, 2026', items: [
    'Notes and Photos are now easy to read in light mode.',
    'The System choice under Appearance can follow your phone. This part needs the next full app build.',
  ] },
  { v: 'v0.0.73', d: 'Dec 16, 2026', items: [
    'Deleted a note by mistake? You can now tap Undo, or shake the phone, to bring it back.',
  ] },
  { v: 'v0.0.72', d: 'Dec 16, 2026', items: [
    'Dragging and recording are smoother. Only the part that moves is redrawn, not the whole app.',
  ] },
  { v: 'v0.0.71', d: 'Dec 16, 2026', items: [
    'Lists now move smoothly when you add, finish, move or delete something.',
  ] },
  { v: 'v0.0.70', d: 'Dec 16, 2026', items: [
    'Small vibrations when you finish a task, pick an option, delete something or drag onto a box.',
  ] },
  { v: 'v0.0.69', d: 'Dec 16, 2026', items: [
    'Appointment reminders are only updated when something about them changed, instead of being rebuilt after every tap.',
  ] },
  { v: 'v0.0.68', d: 'Dec 16, 2026', items: [
    'No more limit on how many tasks, appointments and notes the app can load. Before, anything past 1,000 could have gone missing from the screen.',
  ] },
  { v: 'v0.0.67', d: 'Dec 16, 2026', items: [
    'Quick capture never loses what you typed. With no connection, the task is kept on this phone and sent when you are back online.',
    'If the app closes while a capture is being sorted, it asks you about it the next time you open it.',
  ] },
  { v: 'v0.0.66', d: 'Dec 16, 2026', items: [
    'Taps now work right away. Checking off, moving, editing and deleting change the screen first and save in the background.',
    'If a save fails, the change is put back and you see why.',
  ] },
  { v: 'v0.0.65', d: 'Dec 16, 2026', items: [
    'Day, Notes, Audio and Photos now stay in place at the top of all four screens while you scroll.',
    'The appointment and task sheet is simpler: Cancel and Add stay at the top, and the time wheels open only when you tap Starts or Length.',
    'You can now change the date of an appointment or task right in the sheet.',
  ] },
  { v: 'v0.0.64', d: 'Dec 16, 2026, 4:00 PM', items: [
    'The Day, Notes, Audio and Photos buttons now show at the top of the Audio page too.',
  ] },
  { v: 'v0.0.63', d: 'Dec 16, 2026, 3:50 PM', items: [
    'Version history now looks like Newborn Rhythm: the version shows at the bottom of Settings, and a small Version history link opens the list.',
    'The version number now comes from this list, so every new version shows up here automatically.',
  ] },
  { v: 'v0.0.62', d: 'Dec 16, 2026, 1:37 PM', items: [
    'The app loads faster: all your lists now load at the same time instead of one after another.',
    'If one list fails to load, the others still update.',
    'Typing in Quick capture is smoother, and dragging is lighter.',
  ] },
  { v: 'v0.0.61', d: 'Dec 15, 2026, 4:26 PM', items: [
    'Tap an item in This week to schedule it.',
    'Drag tasks onto time slots on the Day page. The page scrolls by itself near the top or bottom.',
  ] },
  { v: 'v0.0.60', d: 'Dec 15, 2026, 12:36 AM', items: [
    'New Photos page next to Notes and Audio. Take or pick a photo and the AI reads the text.',
    'Upload an audio file to transcribe it, and see how much audio storage you use.',
    'New date picker with Today, Tomorrow, Next week, No date and a month calendar.',
    'Quick capture can add an appointment.',
  ] },
  { v: 'v0.0.59', d: 'Dec 14, 2026, 10:55 PM', items: [
    'Swiping between Day, Notes and Audio now slides. The page follows your finger, and a short swipe snaps back.',
    'The page no longer scrolls while you drag something, so drag and drop is easier to land.',
    'Every note in the Notes list has a DRAG handle. Drag it onto a Matrix box without opening the note.',
    'On the Day page, timed tasks, No time yet tasks and Not finished tasks have a DRAG handle. Start dragging and the Matrix appears at the top. Drop a task on a box to move it there.',
    'Appointments now send a reminder before they start and a Did you make it prompt after they end. When you open the app, it warns you about appointments with no outcome. This needs expo-notifications installed.',
    'Recordings can run up to 3 hours, show their file size, and can be named while recording. Long recordings are split into 15 minute pieces for the AI.',
    'If a screen fails, you now see Something went wrong with a Try again button, instead of the app closing.',
    'Version history now shows the date and time each version was finished. Times are Central.',
    'This needs testing on your phone.',
  ] },
  { v: 'v0.0.58', d: 'Dec 14, 2026, 8:15 AM', items: [
    'Swipe left from Today to reach Notes, then swipe left again to reach Record and Audio. Swipe right to go back one page at a time.',
    'Swiping is paused while you hold a green chip to drag it, and the swipe from Notes to Record is off while a note is open for editing.',
    'This needs testing on your phone: the swipe may compete with scrolling inside the transcript.',
  ] },
  { v: 'v0.0.57', d: 'Dec 14, 2026, 1:40 AM', items: [
    'Shake to undo. Shake the phone twice to bring back the last task or appointment you deleted. A prompt asks you to confirm. It remembers the last 10 deletes and forgets them when you close the app.',
    'After every delete, a Deleted bar appears for a few seconds with an Undo button, for when shaking is not handy.',
    'It covers slide to delete, the Delete button on cards, and the Delete button in the time editor. Notes and recordings are not covered. Shake does nothing while you are recording.',
    'The shake strength needs tuning on your phone.',
  ] },
  { v: 'v0.0.56', d: 'Dec 14, 2026, 1:04 AM', items: [
    'Slide to delete. Drag a row to the left to show a red Delete button, then tap it. A short drag snaps back and nothing is deleted.',
    'It works on Today (hour rows, all-day appointments, No time yet, Not finished, appointment outcome review), the radar list, tasks inside Matrix boxes, and the Calendar day lists.',
    'It is not on notes or recordings yet. A delete cannot be taken back until shake to undo arrives.',
  ] },
  { v: 'v0.0.55', d: 'Dec 14, 2026, 12:44 AM', items: [
    'In an open transcript, every speaker block now has a Play button. It plays just that block, from its time stamp to the next one, and turns into Stop while it plays.',
    'Under Speakers, tap Play all of a name to hear every block by that speaker, one after another.',
    'Playback stops when you start a recording, edit the transcript, rename a speaker, hide the transcript, redo it or delete the recording. The Play buttons are hidden while Select for tasks is on.',
    'Block edges follow the transcript time stamps, so they can be a second or two off. This needs testing on your phone.',
  ] },
  { v: 'v0.0.54', d: 'Dec 13, 2026, 11:58 PM', items: [
    'Quick capture now handles a pasted list. If the note has more than one line, each line becomes its own task and the AI sorts every one into a box. A short message tells you how many were added.',
    'A single line still works as before, with the Move, Date and Undo buttons.',
  ] },
  { v: 'v0.0.53', d: 'Dec 13, 2026, 11:50 PM', items: [
    'Notes now have bullet and numbered lists. In an open note, tap Bullets or Numbers to turn the current line, or every line you have highlighted, into a list. Tap again to turn it off.',
    'Press return at the end of a list item to start the next one. Numbers count up by themselves. Press return on an empty item to end the list.',
    'Typing a dash and a space, or 1. and a space, at the start of a line works the same way.',
  ] },
  { v: 'v0.0.52', d: 'Dec 13, 2026, 11:41 PM', items: [
    'Daily capacity in Settings now has a box for your own number of hours, from 0.5 to 24 in half-hour steps. Type it and tap Set. The 6, 8, 10 and 12 presets still work.',
  ] },
  { v: 'v0.0.51', d: 'Dec 13, 2026, 4:26 AM', items: [
    'The Evening recap (or Good morning) card and the This week card now keep the same shape side by side: same height, corners, padding and title style, and both say Show or Hide.',
  ] },
  { v: 'v0.0.50', d: 'Dec 13, 2026, 4:12 AM', items: [
    'Sheets (Feedback, Ask AI, time editor, version list) are easier to swipe down: the grab area at the top is taller and a shorter, slower pull now closes them.',
  ] },
  { v: 'v0.0.49', d: 'Dec 13, 2026, 3:46 AM', items: [
    'Version history in Settings is now a collapsed card at the bottom. Tap it to show every version, tap again to hide.',
  ] },
  { v: 'v0.0.48', d: 'Dec 13, 2026, 2:12 AM', items: [
    'The Matrix now also sits at the top of the Audio page, and the separate Matrix page is gone.',
    'In an open transcript, tap Select for tasks, then tap the speaker blocks you want. Hold the green chip and drag it onto a Matrix box, or tap a box name, to make one task from everything selected.',
  ] },
  { v: 'v0.0.47', d: 'Dec 7, 2026, 11:51 PM', items: [
    'In an open note, highlight text, or just put the cursor on a line, then hold the green chip and drag it onto a Matrix box to make a task. The note is not changed.',
    'A highlight over several lines becomes one task. Bullet and number markers are dropped from the title.',
  ] },
  { v: 'v0.0.46', d: 'Dec 7, 2026, 10:34 PM', items: [
    'Daily capacity moved to Settings, right after Available hours.',
    'On the Notes page, the radar button now appears only when you have Do-now tasks.',
  ] },
  { v: 'v0.0.45', d: 'Dec 7, 2026, 10:05 PM', items: [
    'The Matrix now sits at the top of the Notes page on Today. Tap a box to open it.',
    'Goals for Today is removed. Radar and capacity stay under the Show button.',
  ] },
  { v: 'v0.0.44', d: 'Dec 7, 2026, 9:43 PM', items: [
    'A yellow banner on Today flags appointments that have ended with no outcome, from the last 14 days.',
    'Tap Review to mark each one Completed or Missed with a single tap.',
  ] },
  { v: 'v0.0.43', d: 'Dec 7, 2026, 9:31 PM', items: [
    'Mark an appointment Completed or Missed. Open it and tap the outcome, then Save.',
    'Completed appointments are dimmed and tagged. Missed ones get a red bar and a tag.',
  ] },
  { v: 'v0.0.42', d: 'Dec 7, 2026, 8:34 PM', items: [
    'Tap the version at the top of the app to see every version and what changed.',
    'The version history in Settings now shows everything at once, with nothing to expand.',
  ] },
  { v: 'v0.0.41', d: 'Dec 7, 2026, 7:22 PM', items: [
    'Recording can now continue while the screen is locked. This needs testing on your phone.',
    'Version history added to Settings.',
  ] },
  { v: 'v0.0.40', d: 'Dec 7, 2026, 6:20 PM', items: [
    'Changing pages no longer restarts a recording or loses it.',
    'The consent prompt no longer repeats after you change pages.',
    'Double-tap the mic to open the Audio page.',
    'The red mic and timer stay visible on every page while recording.',
  ] },
  { v: 'v0.0.39', d: 'Dec 7, 2026, 5:29 PM', items: [
    'Rename speakers across a whole transcript. The app still showed v0.0.38 on this build.',
  ] },
  { v: 'v0.0.38', d: 'Dec 7, 2026, 12:53 PM', items: [
    'The mic records in place, red with a timer, and a tap stops it.',
    'Edit a transcript after it is made.',
  ] },
  { v: 'v0.0.37', d: 'Dec 6, 2026, 11:08 PM', items: [
    'New mic button, Audio row and floating day arrows.',
    'Compact recap cards.',
    'The date moved onto the title line.',
    'One-tap recording.',
  ] },
  { v: 'v0.0.36', d: 'Dec 6, 2026, 6:56 PM', items: [
    'Floating New note button.',
    'Cleaner time editor.',
    'Notes page layout cleanup.',
  ] },
  { v: 'v0.0.35', d: 'Dec 6, 2026, 6:04 PM', items: [
    'Notes grouped by day, with Today first.',
    'Record button on Notes.',
  ] },
  { v: 'v0.0.34', d: 'Dec 6, 2026, 5:41 PM', items: [
    'Dark Notes design.',
    'Drawing inside notes.',
  ] },
  { v: 'v0.0.33', d: 'Dec 6, 2026, 3:24 PM', items: [
    'Notes folders and a full-screen note editor.',
  ] },
  { v: 'v0.0.32', d: 'Dec 6, 2026, 2:34 PM', items: [
    'Matrix and Record moved into the Notes page.',
  ] },
  { v: 'v0.0.29 to v0.0.31', d: 'Dec 6, 2026, 12:57 PM to 1:33 PM', items: [
    'Side-by-side greeting and This week cards.',
    'Routines hidden from the menu and Ask AI. The code is kept.',
    'Notes and lists renamed to Notes, and the To Do List removed.',
  ] },
  { v: 'v0.0.28', d: 'Dec 6, 2026, 12:32 PM', items: [
    'This week card with prep reminders and a last-week recap.',
  ] },
  { v: 'v0.0.27', d: 'Dec 6, 2026, 12:03 PM', items: [
    'Importance and prep time on tasks and appointments.',
  ] },
  { v: 'v0.0.26', d: 'Dec 6, 2026, 11:50 AM', items: [
    'Speaker details collapsed on recordings.',
    'Save audio button on recordings.',
  ] },
  { v: 'v0.0.25', d: 'Dec 6, 2026, 11:37 AM', items: [
    'The Menu button no longer covers controls.',
  ] },
  { v: 'v0.0.24', d: 'Dec 6, 2026, 7:00 AM', items: [
    'Cleaner Today screen.',
    'Daily intro and evening recap.',
  ] },
  { v: 'v0.0.23', d: 'Dec 5, 2026, 11:13 PM', items: [
    'Sign out in Settings.',
    'Day arrows moved to the bottom.',
    'Past and Future labels on days.',
    'Title on top.',
    'One overdue alert.',
  ] },
  { v: 'v0.0.22', d: 'Dec 5, 2026, 10:43 PM', items: [
    'Day arrows on Today.',
    'The list fills the screen.',
    'Light and dark theme.',
  ] },
  { v: 'v0.0.21', d: 'Dec 5, 2026, 10:13 PM', items: [
    'Drawing in Notes.',
    'Add appointment on Today.',
    'Errors shown inside the editor.',
  ] },
  { v: 'v0.0.20', d: 'Dec 5, 2026, 10:04 PM', items: [
    'Only the hour list scrolls on Today.',
    'Speaker-colored transcript blocks.',
    'Redo transcript.',
  ] },
  { v: 'v0.0.19', d: 'Dec 5, 2026, 7:31 PM', items: [
    'Swipe to Notes from any screen.',
    'Long transcript turns split into short paragraphs.',
  ] },
  { v: 'v0.0.18', d: 'Dec 5, 2026, 4:05 PM', items: [
    'Swipe down to close sheets.',
    'Swipe between Day and Notes.',
    'Rename recordings, with a larger transcript split by speaker.',
    'Settings switch for the recording consent reminder.',
  ] },
  { v: 'v0.0.17', d: 'Dec 5, 2026, 3:28 PM', items: [
    'Recordings screen: consent, record up to 1 hour, AI summary and suggested tasks.',
  ] },
  { v: 'v0.0.16', d: 'Dec 5, 2026, 12:05 PM', items: [
    'Settings page with optional available hours.',
    'Different hours per weekday.',
    'Hours outside your window hidden or dimmed.',
    'Optional break.',
  ] },
  { v: 'v0.0.15', d: 'Dec 3, 2026, 11:34 AM', items: [
    'Hour-by-hour Today in 30-minute rows.',
    'Spinning wheel pickers.',
    'Fan menu.',
  ] },
  { v: 'v0.0.14', d: 'Dec 2, 2026, 11:18 PM', items: [
    '12-hour times.',
    'Full-day plan window.',
    'Edit notes and tasks.',
    'Code split into modules.',
  ] },
  { v: 'v0.0.11', d: 'Nov 30, 2026, 9:21 PM', items: [
    'Today home tab with an hourly schedule, pinned notes, do-now and overdue.',
  ] },
  { v: 'v0.0.10', d: 'Nov 30, 2026, 8:16 PM', items: [
    'Dark keyboard.',
    'Bubble buttons on the right.',
    'Siri setup.',
    'Refresh when you return to the app.',
  ] },
  { v: 'v0.0.9', d: 'Nov 30, 2026, 7:57 PM', items: [
    'Hour-by-hour daily schedule with task blocks and appointments.',
  ] },
  { v: 'v0.0.8', d: 'Nov 30, 2026, 7:39 PM', items: [
    'Floating Ask AI and Feedback bubble.',
  ] },
  { v: 'v0.0.7', d: 'Nov 30, 2026, 7:26 PM', items: [
    'Calendar tab.',
    'Due dates.',
    'Calendar subscription link.',
  ] },
  { v: 'v0.0.6', d: 'Nov 30, 2026, 7:02 PM', items: [
    'Done button.',
    'Completed list.',
    'Report tab.',
  ] },
  { v: 'v0.0.5', d: 'Nov 30, 2026, 3:15 PM', items: [
    'Inbox removed.',
    'AI capture straight into a box, with undo, adjust and learning.',
  ] },
  { v: 'v0.0.4', d: 'Nov 30, 2026, 1:56 PM', items: [
    'Thumb-friendly layout.',
    'Bigger buttons.',
    'Quick capture bar.',
  ] },
  { v: 'v0.0.3', d: 'Nov 30, 2026, 1:40 PM', items: [
    'Saved routines.',
    'AI day plan and routine suggestions.',
  ] },
  { v: 'v0.0.2', d: 'Nov 30, 2026, 1:11 PM', items: [
    'Personal Gemini key option.',
    'Clearer AI errors.',
  ] },
  { v: 'v0.0.1', d: 'Nov 29, 2026, 11:19 PM', items: [
    'Login.',
    'Saving to Supabase.',
    'AI sort and review.',
  ] },
];

// The newest entry at the top of CHANGELOG is the newest code. app.config.js reads it, so the next
// build Apple gets carries that number. Updates sent over the air between builds add entries here too,
// but they do not change the number Apple shows for the app already on the phone.
// Entries starting with v0. are from before the app was on TestFlight.
export const VERSION = CHANGELOG[0].v;

const num = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
const newer = (a, b) => {
  const x = num(a), y = num(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
// The version Apple and TestFlight show for the app on this phone, for example "1.0.12".
// In Expo Go and on the web there is no Apple version, so it falls back to the newest code.
export const appleVersion = () => {
  try {
    const A = require('expo-application');
    if (A && A.applicationId === 'com.figureingitout.lifeinorder' && A.nativeApplicationVersion) return A.nativeApplicationVersion;
  } catch (e) {}
  return VERSION.replace(/^v/, '');
};
// What the top of the screen shows: the Apple version, for example "v1.0.12".
export const SHOWN = () => 'v' + appleVersion();
// Is this change log entry newer than the Apple version, so it came by update?
export const byUpdate = v => newer(v, appleVersion());

// The build number Apple shows next to the version, for example "1.0.1 (7)". Empty in Expo Go and on the web.
export const buildNumber = () => {
  try {
    return require('expo-application').nativeBuildVersion || '';
  } catch (e) {
    return '';
  }
};
// When the update this phone is running was sent, for example "Dec 18". Empty for the version built into the app.
const updateDate = () => {
  try {
    const U = require('expo-updates');
    if (!U || U.isEmbeddedLaunch || !U.createdAt) return '';
    return new Date(U.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch (e) {
    return '';
  }
};
// "1.0.12 (8)", the same as TestFlight shows.
export const versionWithBuild = () => {
  const b = buildNumber();
  return 'Version ' + appleVersion() + (b && /^\d+$/.test(b) ? ' (' + b + ')' : '');
};
// The update on top of that build, for example "Dec 22 (v1.0.13)". Empty when there is none.
export const updateLine = () => {
  const u = updateDate();
  if (!u) return '';
  return u + (byUpdate(VERSION) ? ' (' + VERSION + ')' : '');
};

function Entry({ e }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={[s.small, { color: '#edf1f8', fontWeight: '700' }]}>
        {e.v}
        {byUpdate(e.v) && <Text style={{ fontWeight: '400', color: '#78e2c3' }}>{'  ·  update'}</Text>}
        {!!e.d && <Text style={{ fontWeight: '400', color: '#95a5bc' }}>{'  ·  ' + e.d}</Text>}
      </Text>
      {e.items.map((t, i) => (
        <Text key={i} style={[s.small, { marginTop: 3, lineHeight: 18 }]}>{'•  ' + t}</Text>
      ))}
    </View>
  );
}

export function VersionList({ noTitle }) {
  return (
    <View>
      {!noTitle && <Text style={s.cardTitle}>Version history</Text>}
      {CHANGELOG.map((e, i) => (
        <View key={e.v}>
          {/^v0\./.test(e.v) && (i === 0 || !/^v0\./.test(CHANGELOG[i - 1].v)) && <Text style={[s.small, { marginTop: 22, color: '#78e2c3', fontWeight: '700' }]}>Earlier development</Text>}
          <Entry e={e} />
        </View>
      ))}
    </View>
  );
}

export default function VersionHistory() {
  const [open, setOpen] = React.useState(false);
  return (
    <View style={{ marginTop: 18, marginBottom: 10, paddingHorizontal: 8 }}>
      <Text style={[s.small, { textAlign: 'center' }]}>{'Life In Order \u00b7 ' + versionWithBuild()}</Text>
      {!!updateLine() && <Text style={[s.small, { textAlign: 'center', fontSize: 12, opacity: 0.75, marginTop: 2 }]}>{'Update ' + updateLine()}</Text>}
      <Pressable onPress={() => setOpen(o => !o)} hitSlop={12}>
        <Text style={[s.small, { textAlign: 'center', marginTop: 10, fontSize: 12, opacity: 0.75 }]}>
          {open ? 'Hide version history' : 'Version history'}
        </Text>
      </Pressable>
      {open && <VersionList noTitle />}
    </View>
  );
}
