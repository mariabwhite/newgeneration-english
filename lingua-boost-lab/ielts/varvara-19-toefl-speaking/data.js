// L19 TOEFL Speaking Lab — all content data. Reusable.
// 15 scenarios × 7 sentences = 105 Listen-and-Repeat items
// 10 interviews × 4 questions = 40 speaking prompts
// Voice rotation: 3 natural US/UK voices

window.L19_DATA = {
  scenarios: [
    { id: "s01", slug: "library", title: "University Library", voice: "en-US-JennyNeural",
      intro: "You are being trained to work at the university library. Listen to your supervisor and repeat what she says.",
      items: [
        "The library closes at nine.",
        "Please keep your student card ready.",
        "Reference books cannot be borrowed overnight.",
        "You can reserve a study room through our website.",
        "Students who need headphones should ask at the information desk.",
        "If the printer runs out of paper, please let a member of staff know.",
        "Before leaving the building, make sure you have collected all your belongings and returned any books you borrowed."
      ]
    },
    { id: "s02", slug: "art-museum", title: "Art Museum", voice: "en-GB-LibbyNeural",
      intro: "You are helping visitors at a university art gallery.",
      items: [
        "Admission is free for students.",
        "Large bags must be left downstairs.",
        "Our temporary exhibition opens next Wednesday.",
        "You may take photographs unless otherwise indicated.",
        "The paintings displayed upstairs were donated by local collectors.",
        "Anyone interested in a guided tour should register at the reception desk.",
        "If you would like to learn more about an individual painting, scan the code displayed on the wall beside it."
      ]
    },
    { id: "s03", slug: "dining-hall", title: "Dining Hall", voice: "en-US-GuyNeural",
      intro: "You are shadowing a supervisor at the campus dining hall.",
      items: [
        "The kitchen closes at eight.",
        "Please return your tray to the counter.",
        "Vegetarian dishes are marked with a green label.",
        "Students can top up their meal cards at the entrance.",
        "Hot drinks may not be taken into the upstairs reading area.",
        "If you have any food allergies, please speak to the chef before ordering.",
        "Anyone who uses the microwave must clean it afterwards and switch off the power at the wall."
      ]
    },
    { id: "s04", slug: "science-building", title: "Science Building", voice: "en-US-JennyNeural",
      intro: "You are shown around the newly refurbished science building.",
      items: [
        "This lab opens at seven.",
        "Lab coats are provided at the desk.",
        "Mobile phones should be switched to silent inside.",
        "Experiments cannot be left running without a supervisor present.",
        "The second floor is reserved for postgraduate research students.",
        "Please read the safety notice before using any of the equipment in this room.",
        "Anyone who notices a chemical spill must report it immediately to the technician on duty."
      ]
    },
    { id: "s05", slug: "bookstore", title: "Campus Bookstore", voice: "en-GB-LibbyNeural",
      intro: "You are helping at the university bookstore.",
      items: [
        "The bookstore opens at ten.",
        "Textbooks are on the second floor.",
        "Members receive a ten percent discount on stationery.",
        "You can order any book that is currently out of stock.",
        "Secondhand copies of older editions are usually available in the basement.",
        "Please keep your receipt if you would like to return a book within two weeks.",
        "Students who have ordered reading lists online can collect their packages from the counter near the main entrance."
      ]
    },
    { id: "s06", slug: "sports-centre", title: "Sports Centre", voice: "en-US-GuyNeural",
      intro: "You are being shown around the student sports centre.",
      items: [
        "The gym closes at eleven.",
        "Members must scan their cards at reception.",
        "Lockers are available on both floors of the building.",
        "Towels are provided free of charge for swimming pool users.",
        "You should book a court in advance if you want to play tennis.",
        "Classes with limited places must be reserved at least twenty-four hours ahead.",
        "Anyone using the climbing wall for the first time has to attend a short safety briefing with one of our instructors."
      ]
    },
    { id: "s07", slug: "botanical-garden", title: "Botanical Garden", voice: "en-US-JennyNeural",
      intro: "You have just started volunteering at a botanical garden.",
      items: [
        "Please stay on the marked paths.",
        "The greenhouse is open until five.",
        "These plants grow best in humid conditions.",
        "Visitors are welcome to explore the gardens independently.",
        "The tropical collection is located behind the main entrance.",
        "Children must be accompanied by an adult when entering the glasshouse.",
        "Visitors who wish to join the afternoon tour should wait near the fountain until their guide arrives."
      ]
    },
    { id: "s08", slug: "photography-studio", title: "Photography Studio", voice: "en-GB-LibbyNeural",
      intro: "You are training as an assistant in the campus photography studio.",
      items: [
        "Studio lights heat up quickly.",
        "Please do not touch the backdrops.",
        "Cameras must be returned before six in the evening.",
        "Students can book two-hour slots through the online calendar.",
        "Memory cards are available at the equipment desk on the ground floor.",
        "If a piece of equipment stops working, label it clearly and leave a note for the technician.",
        "Anyone using the darkroom for the first time should ask a member of staff to demonstrate the chemical safety procedures."
      ]
    },
    { id: "s09", slug: "student-residence", title: "Student Residence", voice: "en-US-GuyNeural",
      intro: "You are helping new students at their residence hall.",
      items: [
        "Quiet hours begin at ten.",
        "Please recycle bottles and cans here.",
        "Common rooms are cleaned twice a week.",
        "Residents must register any overnight visitors online.",
        "The laundry room is located at the end of the ground-floor corridor.",
        "If your room key is lost, you should contact the warden as soon as possible.",
        "Anyone planning to move out at the end of this semester must give two weeks' written notice to the housing office."
      ]
    },
    { id: "s10", slug: "conference-hall", title: "Conference Hall", voice: "en-US-JennyNeural",
      intro: "You are assisting at a university conference.",
      items: [
        "The keynote begins at ten.",
        "Please silence your phones during sessions.",
        "Coffee breaks are held in the atrium downstairs.",
        "Speakers should upload their slides an hour in advance.",
        "Attendees without a name badge will not be admitted to afternoon panels.",
        "If you would like to ask a question, please wait for a microphone to reach your seat.",
        "Delegates who need a parking permit should fill in the request form at the registration desk before the end of the day."
      ]
    },
    { id: "s11", slug: "train-station", title: "Train Station", voice: "en-GB-LibbyNeural",
      intro: "You are training as a station assistant.",
      items: [
        "The next train leaves at six.",
        "Tickets must be shown at the barrier.",
        "Platforms three and four are closed for maintenance.",
        "Passengers are reminded not to leave their luggage unattended.",
        "The information desk is open between seven in the morning and ten at night.",
        "If your train is cancelled, you can claim a refund through our website within one month.",
        "Passengers travelling with bicycles should board the rear carriage and secure their bikes in the designated area before the train departs."
      ]
    },
    { id: "s12", slug: "arts-festival", title: "University Arts Festival", voice: "en-US-GuyNeural",
      intro: "You are volunteering at the annual university arts festival.",
      items: [
        "The festival begins at noon.",
        "Tickets are available at the entrance.",
        "Most workshops are included in the admission price.",
        "The outdoor performances may be cancelled if it rains.",
        "Visitors interested in photography should head towards the second pavilion.",
        "Students who have registered for the painting workshop must bring their own materials.",
        "If you are attending more than one performance this evening, please allow enough time to walk between the different venues."
      ]
    },
    { id: "s13", slug: "student-services", title: "Student Services", voice: "en-US-JennyNeural",
      intro: "You are learning to assist international students at your university.",
      items: [
        "Please complete this online form.",
        "Bring your passport to the appointment.",
        "Our office is closed during public holidays.",
        "You will receive a confirmation email after registering.",
        "Students with visa questions can arrange a confidential appointment.",
        "If your contact details change, you must update them through the student portal.",
        "Anyone planning to study abroad next semester should discuss the application requirements with their academic adviser before the deadline."
      ]
    },
    { id: "s14", slug: "natural-history-museum", title: "Natural History Museum", voice: "en-GB-LibbyNeural",
      intro: "You are shadowing a guide at the natural history museum.",
      items: [
        "The dinosaur hall opens at nine.",
        "Please do not touch the exhibits.",
        "Flash photography is prohibited in all galleries.",
        "Audio guides are available in six different languages.",
        "The temporary exhibition on insects runs until the end of April.",
        "School groups should check in at the education desk before entering the main hall.",
        "Visitors who wish to attend one of today's lectures must collect a free ticket from the information point by noon."
      ]
    },
    { id: "s15", slug: "university-theatre", title: "University Theatre", voice: "en-US-GuyNeural",
      intro: "You are training as a front-of-house volunteer at the university theatre.",
      items: [
        "Doors open at seven.",
        "Latecomers may not be seated immediately.",
        "The performance lasts two hours with one interval.",
        "Audience members are asked to switch off all electronic devices.",
        "Refreshments can be ordered in advance and collected during the interval.",
        "If someone in the audience feels unwell, please contact the duty manager at once.",
        "Guests who have booked a box should enter through the side staircase and present their reservation to the usher on duty."
      ]
    }
  ],

  interviews: [
    { id: "i01", slug: "art-museums", theme: "Art & Museums", voice: "en-US-JennyNeural",
      questions: [
        "How often do you visit museums?",
        "Describe an exhibition you really enjoyed.",
        "Should museums offer more digital experiences?",
        "Should public museums be free for everyone?"
      ]
    },
    { id: "i02", slug: "learning-habits", theme: "Learning Habits", voice: "en-GB-LibbyNeural",
      questions: [
        "Where do you usually study?",
        "Describe a study method that works well for you.",
        "Is studying with other people more effective than studying alone?",
        "Should universities teach students how to learn independently?"
      ]
    },
    { id: "i03", slug: "memory-technology", theme: "Memory & Technology", voice: "en-US-GuyNeural",
      questions: [
        "What tools help you remember information?",
        "Describe something difficult that you once had to memorise.",
        "Are smartphones making people more forgetful?",
        "Should schools place less emphasis on memorisation?"
      ]
    },
    { id: "i04", slug: "university-life", theme: "University Life", voice: "en-US-JennyNeural",
      questions: [
        "What matters most when choosing a university?",
        "Describe a learning environment you really enjoy.",
        "Is living on campus beneficial for students?",
        "Should universities organise more extracurricular activities?"
      ]
    },
    { id: "i05", slug: "reading-habits", theme: "Reading Habits", voice: "en-GB-LibbyNeural",
      questions: [
        "What do you enjoy reading in your free time?",
        "Tell me about a book that has stayed with you.",
        "Are digital books as effective as printed ones?",
        "Should students be allowed to choose what they read at school?"
      ]
    },
    { id: "i06", slug: "communication", theme: "Communication", voice: "en-US-GuyNeural",
      questions: [
        "How do you normally keep in touch with friends?",
        "Describe a conversation that you remember well.",
        "Is face-to-face communication becoming less common?",
        "Should communication skills be taught at university?"
      ]
    },
    { id: "i07", slug: "travel", theme: "Travel", voice: "en-US-JennyNeural",
      questions: [
        "What kind of places do you most enjoy visiting?",
        "Describe a trip that changed the way you think.",
        "Is it better to travel alone or with other people?",
        "Should universities encourage students to study abroad?"
      ]
    },
    { id: "i08", slug: "artificial-intelligence", theme: "Artificial Intelligence", voice: "en-GB-LibbyNeural",
      questions: [
        "How do you use AI tools in your daily life?",
        "Describe a situation where AI genuinely helped you.",
        "Will AI replace certain creative professions?",
        "Should universities require students to learn how AI works?"
      ]
    },
    { id: "i09", slug: "cultural-heritage", theme: "Cultural Heritage", voice: "en-US-GuyNeural",
      questions: [
        "Which historical place in your region is most important to you?",
        "Describe a tradition that your family keeps.",
        "Should governments spend more money protecting cultural heritage?",
        "Is cultural heritage still relevant for young people today?"
      ]
    },
    { id: "i10", slug: "time-management", theme: "Time Management", voice: "en-US-JennyNeural",
      questions: [
        "How do you usually plan your week?",
        "Describe a time when you had to meet a difficult deadline.",
        "Is it better to focus on one task at a time or several?",
        "Should universities teach students time-management skills?"
      ]
    }
  ],

  functionWordPairs: [
    ["The exhibition opens on Friday.",                "The exhibition opens this Friday."],
    ["You can leave your bag here.",                   "You could leave your bag here."],
    ["The books are on the upper shelf.",              "The books are under the upper shelf."],
    ["Visitors have been informed.",                   "Visitors had been informed."],
    ["A guide will meet you outside.",                 "The guide will meet you outside."],
    ["Students must register before noon.",            "Students must register by noon."],
    ["The lecture starts at ten.",                     "The lecture starts after ten."],
    ["She is talking to the dean.",                    "She was talking to the dean."],
    ["Please return the keys to reception.",           "Please return the keys at reception."],
    ["We can offer you a discount.",                   "We could offer you a discount."],
    ["Books must be collected on Monday.",             "Books must be collected by Monday."],
    ["The office is open until five.",                 "The office is open since five."],
    ["He has been working on the paper.",              "He had been working on the paper."],
    ["Please wait in the main corridor.",              "Please wait by the main corridor."],
    ["Anyone can join the workshop.",                  "Everyone can join the workshop."],
    ["She said the results will be ready.",            "She said the results would be ready."],
    ["The booking closes on Thursday.",                "The booking closes this Thursday."],
    ["He walked through the garden.",                  "He walked around the garden."],
    ["I remember meeting her in Rome.",                "I remember to meet her in Rome."],
    ["Students should bring their laptops.",           "Students shouldn't bring their laptops."]
  ],

  chunking: [
    { chunks: ["Students who need additional materials", "can contact the librarian", "at the information desk", "before the library closes."] },
    { chunks: ["Visitors who wish to join the afternoon tour", "should wait near the fountain", "until their guide arrives."] },
    { chunks: ["Anyone planning to study abroad next semester", "should discuss the application requirements", "with their academic adviser", "before the deadline."] },
    { chunks: ["Delegates who need a parking permit", "should fill in the request form", "at the registration desk", "before the end of the day."] },
    { chunks: ["Students who have registered for the painting workshop", "must bring their own materials."] },
    { chunks: ["If the printer runs out of paper,", "please let a member of staff know."] },
    { chunks: ["Before leaving the building,", "make sure you have collected all your belongings", "and returned any books you borrowed."] },
    { chunks: ["Anyone using the climbing wall for the first time", "has to attend a short safety briefing", "with one of our instructors."] },
    { chunks: ["Anyone who uses the microwave", "must clean it afterwards", "and switch off the power at the wall."] },
    { chunks: ["Passengers travelling with bicycles", "should board the rear carriage", "and secure their bikes in the designated area", "before the train departs."] },
    { chunks: ["Visitors who wish to attend one of today's lectures", "must collect a free ticket", "from the information point by noon."] },
    { chunks: ["Guests who have booked a box", "should enter through the side staircase", "and present their reservation", "to the usher on duty."] },
    { chunks: ["If you are attending more than one performance this evening,", "please allow enough time", "to walk between the different venues."] },
    { chunks: ["Anyone who notices a chemical spill", "must report it immediately", "to the technician on duty."] },
    { chunks: ["Anyone planning to move out at the end of this semester", "must give two weeks' written notice", "to the housing office."] }
  ],

  memoryLadders: [
    { theme: "Gallery",   levels: [
      "The gallery opens at ten.",
      "The gallery opens at ten on weekdays.",
      "The gallery opens at ten on weekdays and eleven on weekends.",
      "The gallery opens at ten on weekdays and eleven on weekends, except public holidays.",
      "The gallery opens at ten on weekdays and eleven on weekends, except public holidays when it may close completely."
    ]},
    { theme: "Library",   levels: [
      "The library is quiet today.",
      "The library is quiet today because of the exams.",
      "The library is quiet today because of the exams starting next week.",
      "The library is quiet today because of the exams starting next week in the main hall.",
      "The library is quiet today because of the exams starting next week in the main hall on the top floor."
    ]},
    { theme: "Lecture",   levels: [
      "The lecture is in room five.",
      "The lecture is in room five on the second floor.",
      "The lecture is in room five on the second floor of the new building.",
      "The lecture is in room five on the second floor of the new building near the cafeteria.",
      "The lecture is in room five on the second floor of the new building near the cafeteria across from the library."
    ]},
    { theme: "Workshop",  levels: [
      "The workshop lasts two hours.",
      "The workshop lasts two hours with a short break.",
      "The workshop lasts two hours with a short break for refreshments.",
      "The workshop lasts two hours with a short break for refreshments provided in the lobby.",
      "The workshop lasts two hours with a short break for refreshments provided in the lobby by the organising team."
    ]},
    { theme: "Deadline",  levels: [
      "The deadline is this Friday.",
      "The deadline is this Friday at midnight.",
      "The deadline is this Friday at midnight for the final draft.",
      "The deadline is this Friday at midnight for the final draft of your research proposal.",
      "The deadline is this Friday at midnight for the final draft of your research proposal submitted through the online portal."
    ]},
    { theme: "Permit",    levels: [
      "You need a parking permit.",
      "You need a parking permit to use the main car park.",
      "You need a parking permit to use the main car park between Monday and Friday.",
      "You need a parking permit to use the main car park between Monday and Friday during term time.",
      "You need a parking permit to use the main car park between Monday and Friday during term time, which can be collected at reception."
    ]},
    { theme: "Tour",      levels: [
      "The tour begins at two.",
      "The tour begins at two at the main gate.",
      "The tour begins at two at the main gate near the fountain.",
      "The tour begins at two at the main gate near the fountain and lasts about an hour.",
      "The tour begins at two at the main gate near the fountain and lasts about an hour, finishing at the gift shop."
    ]},
    { theme: "Allergies", levels: [
      "Please tell us about any allergies.",
      "Please tell us about any allergies you may have.",
      "Please tell us about any allergies you may have before you order.",
      "Please tell us about any allergies you may have before you order any food from the menu.",
      "Please tell us about any allergies you may have before you order any food from the menu so our kitchen can prepare safely."
    ]},
    { theme: "Scanner",   levels: [
      "Scan the code at the entrance.",
      "Scan the code at the entrance to log your visit.",
      "Scan the code at the entrance to log your visit and receive updates.",
      "Scan the code at the entrance to log your visit and receive updates about tonight's programme.",
      "Scan the code at the entrance to log your visit and receive updates about tonight's programme on your phone."
    ]},
    { theme: "Reservation", levels: [
      "Please make a reservation first.",
      "Please make a reservation first through the online system.",
      "Please make a reservation first through the online system at least one day ahead.",
      "Please make a reservation first through the online system at least one day ahead to guarantee a place.",
      "Please make a reservation first through the online system at least one day ahead to guarantee a place at the workshop you prefer."
    ]}
  ],

  backwardBuildups: [
    { full: "Visitors can collect their tickets at the information desk by the main entrance.",
      steps: [
        "by the main entrance",
        "at the information desk by the main entrance",
        "can collect their tickets at the information desk by the main entrance",
        "Visitors can collect their tickets at the information desk by the main entrance."
      ]
    },
    { full: "Please return your library card to the counter before you leave the reading room.",
      steps: [
        "before you leave the reading room",
        "to the counter before you leave the reading room",
        "Please return your library card to the counter before you leave the reading room."
      ]
    },
    { full: "Students may borrow laptops from the help desk on the ground floor of the main library.",
      steps: [
        "of the main library",
        "on the ground floor of the main library",
        "from the help desk on the ground floor of the main library",
        "Students may borrow laptops from the help desk on the ground floor of the main library."
      ]
    },
    { full: "Please submit the completed form to the administrator by the end of the week.",
      steps: [
        "by the end of the week",
        "to the administrator by the end of the week",
        "Please submit the completed form to the administrator by the end of the week."
      ]
    },
    { full: "Students who need special accommodation should contact the disability office at least two weeks in advance.",
      steps: [
        "at least two weeks in advance",
        "the disability office at least two weeks in advance",
        "should contact the disability office at least two weeks in advance",
        "Students who need special accommodation should contact the disability office at least two weeks in advance."
      ]
    },
    { full: "The guided tour of the exhibition takes place every Saturday afternoon at three o'clock.",
      steps: [
        "at three o'clock",
        "every Saturday afternoon at three o'clock",
        "takes place every Saturday afternoon at three o'clock",
        "The guided tour of the exhibition takes place every Saturday afternoon at three o'clock."
      ]
    },
    { full: "Please leave your bags in the locker provided at the entrance to the gallery.",
      steps: [
        "to the gallery",
        "at the entrance to the gallery",
        "in the locker provided at the entrance to the gallery",
        "Please leave your bags in the locker provided at the entrance to the gallery."
      ]
    },
    { full: "Students must present a valid identity card to the receptionist before entering the examination room.",
      steps: [
        "before entering the examination room",
        "to the receptionist before entering the examination room",
        "must present a valid identity card to the receptionist before entering the examination room",
        "Students must present a valid identity card to the receptionist before entering the examination room."
      ]
    },
    { full: "The afternoon workshop will be held in the seminar room on the first floor of the library.",
      steps: [
        "of the library",
        "on the first floor of the library",
        "in the seminar room on the first floor of the library",
        "The afternoon workshop will be held in the seminar room on the first floor of the library."
      ]
    },
    { full: "Visitors are kindly requested to keep their voices down in the quiet study area on the top floor.",
      steps: [
        "on the top floor",
        "in the quiet study area on the top floor",
        "to keep their voices down in the quiet study area on the top floor",
        "Visitors are kindly requested to keep their voices down in the quiet study area on the top floor."
      ]
    }
  ],

  errorCorrection: [
    { prompt: "The exhibition opens on next Wednesday.",     fix: "The exhibition opens next Wednesday.",     tag: "preposition" },
    { prompt: "Students must to register before noon.",       fix: "Students must register before noon.",       tag: "modal" },
    { prompt: "She have been working here since March.",     fix: "She has been working here since March.",   tag: "auxiliary" },
    { prompt: "Please leave your bags at downstairs.",        fix: "Please leave your bags downstairs.",        tag: "preposition" },
    { prompt: "The paintings was donated by local collectors.", fix: "The paintings were donated by local collectors.", tag: "number agreement" },
    { prompt: "Anyone want to join should register online.", fix: "Anyone who wants to join should register online.", tag: "relative clause" },
    { prompt: "He said me that the results would be ready.", fix: "He told me that the results would be ready.", tag: "verb choice" },
    { prompt: "The lecture will held in room five.",          fix: "The lecture will be held in room five.",     tag: "passive" },
    { prompt: "You must return book until Friday.",           fix: "You must return the book by Friday.",        tag: "article + preposition" },
    { prompt: "Students which need help can ask librarian.", fix: "Students who need help can ask the librarian.", tag: "relative + article" }
  ],

  // Voices used across the module
  voices: {
    "en-US-JennyNeural": "Jenny · US",
    "en-GB-LibbyNeural": "Libby · UK",
    "en-US-GuyNeural":   "Guy · US"
  }
};
