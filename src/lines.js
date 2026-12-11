/* lines.js: every word the learner reads or hears, in one file.
   LINES[id] = [speaker, caption, spoken]. "spoken" is only given when the voice reads it differently
   from the caption (tail numbers, times). tools/vo.py reads this file to know what to record,
   and tools/storyboard.py prints the storyboard from it. Translating the lesson means translating this file. */
window.LINES = {
  /* 1. Opening film */
  a1: ["nar", "05:40. Minus eighteen on the apron. Aircraft 214 is booked to launch at 06:30, with an instructor and a student.",
    "Five forty in the morning. Minus eighteen on the apron. Aircraft two one four is booked to launch at six thirty, with an instructor and a student."],
  a2: ["nar", "You're on the day shift. Before you touch an aircraft, you check your toolkit against its foam, one pocket at a time."],
  a3: ["nar", "One pocket is empty. The 10 mm socket.", "One pocket is empty. The ten millimetre socket."],
  a4: ["nar", "The sign-out sheet says this kit was last out at 23:00 last night. On 214.",
    "The sign-out sheet says this kit was last out at eleven last night. On two one four."],
  a5: ["nar", "It might be on a bench. It might be in another kit. Or it might still be inside that aircraft."],

  /* What you'll be able to do, and what you already know */
  o1: ["nar", "By the end of this morning you'll be able to do three things. Report a missing tool the moment you notice it. Search an aircraft, starting where the record points. And close the report, so the record matches what happened."],
  o2: ["nar", "First, from your own experience. When a tool goes missing on a line, where does it usually turn up?"],
  o3: ["nar", "All three happen. Only one of them can hurt somebody, so that's the one the procedure is built around."],

  /* 2. Speak up */
  b1: ["nar", "Sergeant Ross is running the line this morning. She has three aircraft to get out, and the phone hasn't stopped."],
  b2: ["nar", "Nobody else knows the socket is missing yet. What do you do first?"],
  bc1: ["nar", "You start the check and keep your eyes open. Forty minutes later 214 taxis out, and you still haven't seen that socket.",
    "You start the check and keep your eyes open. Forty minutes later, two one four taxis out, and you still haven't seen that socket."],
  bb1: ["nar", "You go through the bench and two other kits. Twelve minutes, and nothing. All that time, 214 stayed on the launch board.",
    "You go through the bench and two other kits. Twelve minutes, and nothing. All that time, two one four stayed on the launch board."],
  b3: ["sgt", "Missing from which kit? Seven. And seven was on 214 last night. Right. That aircraft doesn't move until we know where that socket is.",
    "Missing from which kit? Seven. And seven was on two one four last night. Right. That aircraft doesn't move until we know where that socket is."],
  b4: ["sgt", "You did the right thing coming straight to me."],
  b5: ["nar", "Then Captain Bello walks in. He's flying 214 this morning.", "Then Captain Bello walks in. He's flying two one four this morning."],
  b6: ["cap", "Morning. Is 214 ready? I've got a student waiting, and a slot at 06:30.",
    "Morning. Is two one four ready? I've got a student waiting, and a slot at six thirty."],
  bd1: ["cap", "Ten minutes. Fine. I'll go and start my walkaround."],
  bd2: ["nar", "He heads out to the aircraft. He doesn't know it's on hold, or why."],
  b7: ["cap", "A socket. Okay. I'd rather sit here for an hour than find out where it is at four thousand feet. I'll tell ops we're delayed."],
  b8: ["sgt", "Before anyone pulls a panel, find out where that kit was used. Last night's work on 214 is in Linebook. I'll show you where.",
    "Before anyone pulls a panel, find out where that kit was used. Last night's work on two one four is in Linebook. I'll show you where."],

  /* 3. Raise the report */
  c1: ["nar", "This is a practice copy of Linebook, the unit's maintenance record. Watch the sergeant find last night's work on 214.",
    "This is a practice copy of Linebook, the unit's maintenance record. Watch the sergeant find last night's work on two one four."],
  c2: ["sgt", "Aircraft. 214. Last night's job is at the top of the list: the elevator trim actuator inspection, closed at 23:40.",
    "Aircraft. Two one four. Last night's job is at the top of the list. The elevator trim actuator inspection, closed at twenty-three forty."],
  c3: ["sgt", "Open it, and you see the kit and the panel. Kit seven. Tail access panel 4 left. That's where we look first.",
    "Open it, and you see the kit and the panel. Kit seven. Tail access panel four left. That's where we look first."],
  c4: ["nar", "Now you. Raise a missing tool report for the socket. Start in Tool control."],
  c5: ["sgt", "Good. The report is open, and 214 shows as on hold to everyone who opens this screen. Nobody can release it by mistake now.",
    "Good. The report is open, and two one four shows as on hold to everyone who opens this screen. Nobody can release it by mistake now."],
  c6: ["nar", "On the way out, the sergeant phones Corporal Novak. He did last night's job."],
  c7: ["nov", "The ten mil? I used it on the actuator bracket, behind 4 left. I was sure I put it back. Sergeant, I'm sorry.",
    "The ten mil? I used it on the actuator bracket, behind four left. I was sure I put it back. Sergeant, I'm sorry."],
  c8: ["sgt", "You've told me where to look, and that's what I needed. Go back to sleep."],

  /* 4. Search the aircraft */
  e1: ["nar", "214, with the hold on. You're here for the socket, but a search covers the whole aircraft. Anything that doesn't belong is foreign object debris: FOD.",
    "Two one four, with the hold on. You're here for the socket, but a search covers the whole aircraft. Anything that doesn't belong is foreign object debris. Fod, for short."],
  e2: ["nar", "There are six stations. Take them in any order, and drag to look around."],
  e3: ["nar", "There it is. Resting against the trim rod, where one hard landing could have moved it into the linkage."],
  e4: ["sgt", "That's our socket. Leave the panel open. I'll check that bay myself before it's closed."],
  e5: ["nar", "You came out for one socket. You also found a rag, a bolt and an open latch. That's why the search covers the whole aircraft."],

  /* 5. Close the report */
  f1: ["sgt", "I've checked the bay behind 4 left and closed the panel. Now put the record right. Close the report in Linebook. You don't need me for this one.",
    "I've checked the bay behind four left, and closed the panel. Now put the record right. Close the report in Linebook. You don't need me for this one."],
  f2: ["sgt", "Closed, and checked by someone who isn't you. I'm lifting the hold. 214 is serviceable.",
    "Closed, and checked by someone who isn't you. I'm lifting the hold. Two one four is serviceable."],

  /* FOD walk */
  h1: ["sgt", "Before anything taxis, the line walks the apron. Ninety seconds on stand 214. Bag everything that doesn't belong.",
    "Before anything taxis, the line walks the apron. Ninety seconds, on stand two one four. Bag everything that doesn't belong."],
  h2: ["nar", "That's the walk. Everything in that bag would otherwise have met a tire or a propeller."],

  /* 6. Send-off */
  g1: ["nar", "06:50. Twenty minutes late. The cover comes off, the chocks come out, and then it's the pilot's aircraft.",
    "Six fifty. Twenty minutes late. The cover comes off, the chocks come out, and then it's the pilot's aircraft."],
  g2: ["cap", "214, starting. And thanks for the straight answer this morning.", "Two one four, starting. And thanks for the straight answer this morning."],
  g3: ["nar", "214 taxis out at 06:52. Every tool that went out to that aircraft came back, and the record shows it.",
    "Two one four taxis out at six fifty-two. Every tool that went out to that aircraft came back, and the record shows it."],

  /* Two weeks later: the transfer case */
  t1: ["nar", "Two weeks later. End of your shift, and your 8 mm wrench isn't in its pocket.",
    "Two weeks later. End of your shift, and your eight millimetre wrench isn't in its pocket."],
  t2: ["nar", "You used this kit on two aircraft today. Nobody is going to walk you through it this time. Linebook has what you need."],
  t3: ["sgt", "Battery bay, under the tray. Got it. You had 217 held and the report raised before I'd even heard about it. That's the job.",
    "Battery bay, under the tray. Got it. You had two one seven held, and the report raised, before I'd even heard about it. That's the job."],

  /* 7. Debrief */
  z1: ["nar", "That's the morning. Here's how you handled each part of it."],
};

window.TEXT = {
  title: "Accounted For",
  kicker: "Sample practice lesson · Flight-line tool control",
  lede: "A 10 mm socket is missing from your toolkit, and aircraft 214 launches in fifty minutes. Decide what happens next, find it, and put the record right.",
  meta: "About 15 minutes · Space pauses · The Menu jumps to any chapter",
  disclaimer: "Sample lesson. The unit, people, aircraft, software and procedures are fictional and simplified. Not an official DND or RCAF product.",

  /* id, title, rough seconds (sets the width on the seek bar), voiced lines in the chapter, what the menu says is in it */
  chapters: [
    ["opening", "05:40", 34, 5, "Film opening"],
    ["brief", "What you'll do", 45, 3, "Objectives and a quick poll"],
    ["decide", "Speak up", 80, 8, "Two branching decisions"],
    ["report", "Raise the report", 110, 8, "Software simulation: watch, try, do"],
    ["search", "Search the aircraft", 150, 5, "3D aircraft search, six stations"],
    ["record", "Close the report", 80, 2, "Scored software task"],
    ["walk", "FOD walk", 100, 2, "Timed 3D game, ninety seconds"],
    ["sendoff", "Send-off", 45, 3, "Short closing scene"],
    ["transfer", "Two weeks later", 120, 3, "A second case with no hints"],
    ["debrief", "Debrief", 40, 1, "Results, job aid, survey, LMS log"],
  ],

  objectives: [
    "Report a missing tool the moment you notice it",
    "Search an aircraft, starting where the record points",
    "Close the report so the record matches what happened",
  ],
  poll: {
    kicker: "From your own experience", q: "When a tool goes missing on a line, where does it usually turn up?",
    options: [
      { id: "a", label: "In another kit or on a bench" },
      { id: "b", label: "Inside the last aircraft it was used on" },
      { id: "c", label: "It never turns up" },
    ],
  },

  /* decisions: v = best | ok | bad */
  d1: {
    kicker: "Your first move", q: "Nobody else knows the socket is missing. What do you do first?",
    options: [
      { id: "a", v: "best", label: "Tell Sergeant Ross now",
        title: "Right call", fb: "The sergeant can hold the aircraft and put more people on the search. Neither can happen until she knows." },
      { id: "b", v: "ok", label: "Search the bench and the other kits first",
        title: "Good call to search", fb: "Better: report first. While you searched alone, 214 stayed on the launch board and nobody else knew to look." },
      { id: "c", v: "bad", label: "Start the before-flight check on 214 and watch for it",
        title: "214 is taxiing, and the socket is unaccounted for", fb: "Watching for it while you work isn't a search, and nobody else knew there was anything to look for. A missing tool is reported the moment you notice it." },
    ],
  },
  d2: {
    kicker: "Captain Bello is waiting", q: "What do you tell him?",
    options: [
      { id: "a", v: "best", label: "“Not yet, sir. A socket from the kit used on it last night is missing. It's on hold until we find it.”",
        title: "Right call", fb: "He heard what's missing and what it means for his aircraft, so he can plan around it." },
      { id: "b", v: "bad", label: "“Give us ten minutes, sir. There's only some paperwork to finish before it's ready to go.”",
        title: "He's walking out to an aircraft that's on hold", fb: "He left without the one fact he needed. He can't plan around a risk nobody has told him about." },
      { id: "c", v: "ok", label: "“You'd need to ask Sergeant Ross, sir. She can tell you where things stand with it right now.”",
        title: "Good call: the hold is the sergeant's decision", fb: "Better: give him the facts yourself. You found the empty pocket, so he should hear it from you first." },
    ],
  },

  stations: [
    { id: "nose", n: "Nose and propeller", see: "The blades are clean and the spinner is tight.",
      options: [
        { id: "a", v: "best", label: "Nothing here. Record the station as clear.", fb: "Right. A clear station is still a result, and it goes in the search record." },
        { id: "b", v: "bad", label: "Turn the propeller by hand to check behind it", fb: "Hands stay off the propeller unless the task calls for it. Nothing here needs it." },
        { id: "c", v: "bad", label: "Report the yellow blade tips as damage", fb: "The tips are painted yellow on purpose, so the disc is visible when it turns." },
      ] },
    { id: "pitot", n: "Left wing, pitot tube", see: "A red cover with a streamer is on the pitot tube.",
      options: [
        { id: "a", v: "bad", label: "Take the cover off now and pocket it", fb: "Now nobody can see whether the cover is on, and you have a loose item in your pocket on the flight line." },
        { id: "b", v: "best", label: "Leave it on. It comes off at the send-off.", fb: "Right. The aircraft is on hold, so the cover stays where everyone can see it." },
        { id: "c", v: "bad", label: "Record the cover as foreign object debris", fb: "The cover belongs there, and its streamer says so. FOD is anything that doesn't belong." },
      ] },
    { id: "lwing", n: "Left wing walk", see: "A rag is lying on the wing.",
      options: [
        { id: "a", v: "ok", label: "Put it in your pocket and carry on", fb: "Good call to take it off the wing. Better: bag it and record it, so the next shift knows a rag was left here." },
        { id: "b", v: "bad", label: "Leave it. The airflow will take it.", fb: "At take-off speed it goes wherever the airflow sends it, and the tail is right behind this wing." },
        { id: "c", v: "best", label: "Remove it, bag it and record it as FOD", fb: "Right. The record tells the next shift a rag was left here." },
      ] },
    { id: "tail", n: "Tail, access panel 4L", see: "The panel from last night's job is closed, with every fastener in.",
      options: [
        { id: "a", v: "best", label: "Open the panel and look inside", fb: "Right. The record told you where to look first." },
        { id: "b", v: "bad", label: "It's fastened, so nothing can be in there", fb: "A panel closes just as well over a socket. Last night's job was behind this one." },
        { id: "c", v: "ok", label: "Check the ground under the tail instead", fb: "Good call to look, and the ground is clear. Better: follow the work order. It points behind this panel." },
      ] },
    { id: "rwheel", n: "Right main wheel", see: "A bolt is lying on the apron beside the wheel.",
      options: [
        { id: "a", v: "bad", label: "Kick it clear of the wheel", fb: "It's still on the apron, where the next aircraft's tire or propeller can find it." },
        { id: "b", v: "best", label: "Bag it, record it and tell the sergeant", fb: "Right. A bolt on the apron came off something, and someone needs to find out what." },
        { id: "c", v: "ok", label: "Pick it up and put it in the FOD bin", fb: "Good call to pick it up. Better: record it too. The record is how someone finds out what it came off." },
      ] },
    { id: "cowl", n: "Right engine cowl", see: "One cowl latch is standing open.",
      options: [
        { id: "a", v: "ok", label: "Push it shut and carry on", fb: "Good call to close it. Better: record it too. The sergeant needs to know a latch was found open." },
        { id: "b", v: "best", label: "Close it, check it's flush, record the snag", fb: "Right. It's secure, and the record shows it was found open." },
        { id: "c", v: "bad", label: "Leave it for the pilot's walkaround", fb: "The pilot's walkaround is the last check. It shouldn't be the first to find this." },
      ] },
  ],

  /* FOD walk: things that don't belong (find) and things that do (leave) */
  walk: {
    task: "Find the six things that don't belong on stand 214. Drag to look around, or use the list.",
    find: { washer: "Steel washer", tie: "Cut cable tie", pen: "Pen", cap: "Plastic dust cap", wire: "Length of locking wire", glove: "Work glove" },
    leave: { cone: "Traffic cone", chocks: "Wheel chocks", cart: "Tool cart", ext: "Fire extinguisher", cover: "Pitot cover" },
    belongs: "That belongs here. Five seconds lost.",
    views: [["nose", "Nose"], ["left", "Left wing"], ["tail", "Tail"], ["right", "Right wing"]],
  },

  /* Transfer case */
  transferTask: "Your 8 mm wrench is missing. Find out which aircraft is at risk, then raise the report.",
  t_hold_alt: "Safe, but 212 didn't need holding: the kit was checked complete at 12:05, after the 212 job.",
  tq: {
    kicker: "217 is on hold", q: "Where does the search start?",
    options: [
      { id: "a", v: "bad", label: "Tail access panel 4L, where the socket was",
        title: "That was the last case, not this one", fb: "Two weeks ago the job was behind panel 4L. Today's job on 217 was the battery, so the record points to the battery bay." },
      { id: "b", v: "best", label: "The battery bay, where today's job was",
        title: "Right call", fb: "The work order names the battery bay door. That's where the wrench was last in someone's hand." },
      { id: "c", v: "ok", label: "Nose to tail, every station in order",
        title: "Good call: the whole aircraft does get searched", fb: "Better: start at the battery bay, where the record puts the wrench last, then work outward." },
    ],
  },

  survey: {
    intro: "Three quick ratings. They go to your training section, not on your record.",
    items: [["s1", "I could use this on my next shift."], ["s2", "The practice felt like the real task."], ["s3", "I knew why each answer was right or wrong."]],
    scale: ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"],
  },

  /* Design notes: shown only when a reviewer turns them on (D). One short note per chapter. */
  notes: {
    opening: ["Gain attention", "A 35-second film sets one concrete problem before any teaching (Gagné, event 1). The whole lesson is this one case (Merrill: problem-centred)."],
    brief: ["Objectives, then recall", "Three outcomes in plain words, then a poll with no wrong answer that brings up what technicians already know (Gagné 2 and 3; Merrill: activation)."],
    decide: ["Branching scenario", "A wrong choice plays out as a consequence before any feedback, then rewinds. Second-best choices get “Good call” and one “Better” line. Scored on the first choice."],
    report: ["Watch, then Try", "Software simulation with demonstration first, then guided practice (Merrill: demonstration, application). The form is checked on submit, like the real system, and every wrong entry has its own message."],
    search: ["Real-time 3D inspection", "WebGL with no plug-in and no library. Six stations in any order. Each has a keyboard path and a text description, so the task doesn't depend on seeing the model."],
    record: ["Do", "The same system with the coaching removed (Gagné 6 and 7: elicit performance, give feedback). First-submit scoring. “Show me” is there, and it costs the gold medal."],
    walk: ["Game-based practice", "A 90-second FOD walk builds speed on one discrimination: what belongs here and what doesn't. The list view gives the same task without a pointer."],
    sendoff: ["Close the story", "The delay is shown as the cost of doing it properly, and the pilot's line pays off the honest answer from chapter 3."],
    transfer: ["Assess and transfer", "A new case, new data, no hints (Gagné 8 and 9). The answer has to be reasoned from the kit history, and one distractor is the right answer to the first case."],
    debrief: ["Four levels of evaluation", "Reaction survey (Kirkpatrick 1), score and medals (2), a supervisor follow-up checklist on the job aid (3), and suggested unit measures in the design document (4). The panel shows what was sent to the LMS."],
  },

  /* Linebook practice: Try (guided) */
  tryTask: [
    "Open Tool control.",
    "Select “Raise missing tool report”.",
    "Fill in the kit, the tool, the last job and the hold. Then select “Raise report”.",
  ],
  doTask: "Close report MT-0193. Record where the socket was, what else you found, and who checked.",

  medals: {
    speak: ["Spoke up", "Reported it, and told the pilot straight"],
    search: ["Searched the aircraft", "Six stations, one socket, three other finds"],
    record: ["Closed the record", "The report matches what happened"],
    walk: ["Walked the apron", "Six finds in ninety seconds"],
    transfer: ["Worked it out alone", "New case, right aircraft, right place to look"],
  },
};
