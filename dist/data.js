/* Fictional demonstration records only. Every call creates a fresh sample day. */
(function () {
  "use strict";

  window.CareDeskSeed = function () {
    const now = new Date();
    const localDate = function (value) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, "0");
      const day = String(value.getDate()).padStart(2, "0");
      return year + "-" + month + "-" + day;
    };
    const today = localDate(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = localDate(tomorrowDate);
    const minutesAgo = function (minutes) {
      return new Date(now.getTime() - minutes * 60000).toISOString();
    };
    const daysAgo = function (days) {
      return new Date(now.getTime() - days * 86400000).toISOString();
    };

    const patientRows = [
      ["Meera Nair", 42, "Female", "Vellore", "O+"],
      ["Arjun Rao", 58, "Male", "Katpadi", "B+"],
      ["Ananya Menon", 9, "Female", "Vellore", "A+"],
      ["Ravi Kumar", 36, "Male", "Ranipet", "O+"],
      ["Lakshmi Devi", 64, "Female", "Vellore", "B+"],
      ["Suresh Babu", 51, "Male", "Katpadi", "A+"],
      ["Aarav Shah", 7, "Male", "Vellore", "O+"],
      ["Priya Raman", 33, "Female", "Arcot", "AB+"],
      ["Devika Iyer", 29, "Female", "Vellore", "A-"],
      ["Manoj Das", 47, "Male", "Gudiyatham", "B+"],
      ["Nila Krishnan", 12, "Female", "Katpadi", "O+"],
      ["Karthik Reddy", 39, "Male", "Ranipet", "AB+"],
      ["Farah Ali", 31, "Female", "Vellore", "O-"],
      ["Vijay Prakash", 62, "Male", "Arcot", "B+"],
      ["Ishaan Patel", 5, "Male", "Katpadi", "A+"],
      ["Shalini Bose", 44, "Female", "Vellore", "O+"],
      ["Rohit Mehta", 28, "Male", "Ranipet", "B-"],
      ["Kavitha Suresh", 55, "Female", "Vellore", "AB+"],
      ["Diya Kapoor", 11, "Female", "Katpadi", "O+"],
      ["Naveen Joseph", 46, "Male", "Gudiyatham", "A+"],
      ["Aditi Anand", 24, "Female", "Vellore", "B+"],
      ["Harish Nair", 59, "Male", "Arcot", "O+"],
      ["Tara Varma", 8, "Female", "Katpadi", "A+"],
      ["Deepak Sen", 40, "Male", "Ranipet", "AB-"],
    ];

    const patients = patientRows.map(function (row, index) {
      return {
        id: "P" + (1001 + index),
        name: row[0],
        age: row[1],
        gender: row[2],
        phone: "90000 " + String(index + 1).padStart(5, "0"),
        city: row[3],
        bloodGroup: row[4],
        createdAt: index > 19 ? minutesAgo((24 - index) * 8) : daysAgo(12 + index * 7),
      };
    });

    const doctors = [
      {
        id: "D1",
        name: "Dr. Asha Menon",
        specialty: "General Medicine",
        room: "101",
        fee: 500,
        color: "teal",
        initials: "AM",
        status: "In consultation",
      },
      {
        id: "D2",
        name: "Dr. Vikram Rao",
        specialty: "Cardiology",
        room: "102",
        fee: 800,
        color: "blue",
        initials: "VR",
        status: "In consultation",
      },
      {
        id: "D3",
        name: "Dr. Neha Shah",
        specialty: "Pediatrics",
        room: "103",
        fee: 450,
        color: "purple",
        initials: "NS",
        status: "Available",
      },
      {
        id: "D4",
        name: "Dr. Arun Thomas",
        specialty: "Orthopedics",
        room: "104",
        fee: 700,
        color: "amber",
        initials: "AT",
        status: "Available",
      },
    ];

    // Eight scheduled + five waiting + one called + two consulting + four completed.
    const visitRows = [
      ["D1", "09:00", "completed", 125, 90],
      ["D2", "09:00", "completed", 120, 85],
      ["D3", "09:00", "completed", 115, 80],
      ["D4", "09:00", "completed", 110, 75],
      ["D1", "09:30", "in-consultation", 50, null],
      ["D2", "09:30", "in-consultation", 45, null],
      ["D3", "09:30", "called", 28, null],
      ["D4", "09:30", "waiting", 35, null],
      ["D1", "10:00", "waiting", 24, null],
      ["D2", "10:00", "waiting", 18, null],
      ["D3", "10:00", "waiting", 12, null],
      ["D4", "10:00", "waiting", 5, null],
      ["D1", "10:30", "scheduled", null, null],
      ["D2", "10:30", "scheduled", null, null],
      ["D3", "10:30", "scheduled", null, null],
      ["D4", "10:30", "scheduled", null, null],
      ["D1", "11:00", "scheduled", null, null],
      ["D2", "11:00", "scheduled", null, null],
      ["D3", "11:00", "scheduled", null, null],
      ["D4", "11:00", "scheduled", null, null],
      ["D1", "09:00", "scheduled", null, null],
      ["D2", "09:15", "scheduled", null, null],
      ["D3", "09:30", "scheduled", null, null],
      ["D4", "09:45", "scheduled", null, null],
    ];

    const visits = visitRows.map(function (row, index) {
      const isToday = index < 20;
      return {
        id: "V" + (1001 + index),
        patientId: "P" + (1001 + index),
        doctorId: row[0],
        date: isToday ? today : tomorrow,
        time: row[1],
        type: [4, 5, 9, 13, 17].includes(index) ? "Follow-up" : "Consultation",
        status: row[2],
        token: row[3] === null ? null : "A" + String(index + 1).padStart(3, "0"),
        checkInAt: row[3] === null ? null : minutesAgo(row[3]),
        completedAt: row[4] === null ? null : minutesAgo(row[4]),
        notes: index === 6 ? "Accompanied by parent." : index === 7 ? "Walk-in visit." : "",
        createdAt: daysAgo(index % 4 + 1),
      };
    });

    const billRows = [
      [0, 600, "UPI", 0, true],
      [1, 900, "Card", 0, true],
      [2, 550, "Cash", 0, true],
      [3, 750, "UPI", 50, true],
      [4, 250, "Cash", 0, false],
      [5, 400, "UPI", 0, false],
      [6, 0, "", 0, true],
      [7, 0, "", 0, true],
      [8, 0, "", 0, true],
      [9, 0, "", 0, false],
    ];
    const invoices = billRows.map(function (row, index) {
      const visit = visits[row[0]];
      const doctor = doctors.find(function (item) { return item.id === visit.doctorId; });
      const items = [{ description: visit.type + " — " + doctor.specialty, quantity: 1, unitPrice: doctor.fee }];
      if (row[4]) items.push({ description: "Registration fee", quantity: 1, unitPrice: 100 });
      return {
        id: "INV" + (1001 + index),
        patientId: visit.patientId,
        visitId: visit.id,
        date: today,
        items: items,
        discount: row[3],
        paid: row[1],
        paymentMethod: row[2],
        payments: row[1] > 0 ? [{ amount: row[1], method: row[2], at: minutesAgo(90 - index * 11) }] : [],
      };
    });

    const activity = [
      { id: "ACT1004", message: "Naveen Joseph's appointment confirmed for 11:00.", at: minutesAgo(2), type: "appointment" },
      { id: "ACT1003", message: "Karthik Reddy checked in · token A012.", at: minutesAgo(5), type: "checkin" },
      { id: "ACT1002", message: "₹400 payment recorded for Suresh Babu via UPI.", at: minutesAgo(35), type: "payment" },
      { id: "ACT1001", message: "Deepak Sen registered as P1024.", at: minutesAgo(8), type: "registration" },
    ].sort(function (a, b) { return new Date(b.at) - new Date(a.at); });

    return {
      version: 1,
      patients: patients,
      doctors: doctors,
      visits: visits,
      invoices: invoices,
      activity: activity,
      nextPatient: 1025,
      nextVisit: 1031,
      nextInvoice: 1021,
    };
  };
})();
