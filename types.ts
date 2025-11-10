export interface Student {
  uid: string; // Firebase Auth UID
  rollNo: string;
  name: string;
  email: string;
  department: string;
  subjects: string[];
  registeredFace: string; // base64 string
}

export interface Faculty {
  uid: string; // Firebase Auth UID
  name: string;
  email: string;
  department: string;
  subjects: string[];
  profilePicture?: string; // base64 string
}

export interface TimetableEntry {
  id: string;
  department: string; // The department this entry belongs to
  facultyId: string; // UID of the faculty who owns this entry
  facultyName: string; // Name of the faculty for display
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  time: string; // HH:MM format
  subject: string;
  duration: number; // Duration in minutes
}

export interface AttendanceRecord {
  id?: string;
  studentId: string; // This will be the student's UID
  studentName: string;
  subject: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent';
}

export interface GeolocationCoordinates {
  latitude: number;
  longitude: number;
}

export interface SessionData {
    location: GeolocationCoordinates;
    timestamp: number;
}