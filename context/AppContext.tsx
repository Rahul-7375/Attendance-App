import React, { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
import { Student, TimetableEntry, AttendanceRecord, SessionData, Faculty } from '../types';
import { auth, db } from '../firebase/config';

// Define the shape of the context
interface AppContextType {
  currentUser: any | null;
  userRole: 'student' | 'faculty' | null;
  currentStudent: Student | null;
  currentFaculty: Faculty | null;
  loadingAuth: boolean;
  students: Student[];
  timetable: TimetableEntry[];
  addTimetableEntry: (entry: Omit<TimetableEntry, 'id' | 'facultyId' | 'facultyName' | 'department'>) => Promise<void>;
  updateTimetableEntry: (entry: TimetableEntry) => Promise<void>;
  deleteTimetableEntry: (id: string) => Promise<void>;
  attendance: AttendanceRecord[];
  activeSession: SessionData | null;
  setActiveSession: React.Dispatch<React.SetStateAction<SessionData | null>>;
  signUp: (email: string, password: string, role: 'student' | 'faculty', details: any) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  addAttendanceRecord: (record: Omit<AttendanceRecord, 'id'>) => Promise<void>;
  deleteStudent: (uid: string) => Promise<void>;
  markManualAttendance: (studentUid: string, subject: string) => Promise<void>;
  updateFacultyProfile: (details: Partial<Omit<Faculty, 'uid' | 'email' | 'department' | 'subjects'>>) => Promise<void>;
  updateStudentProfile: (details: Partial<Omit<Student, 'uid' | 'email' | 'department' | 'subjects'>>) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  deleteAttendanceRecord: (id: string) => Promise<void>;
  deleteMultipleAttendanceRecords: (ids: string[]) => Promise<void>;
  deleteAllAttendanceRecords: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [userRole, setUserRole] = useState<'student' | 'faculty' | null>(null);
  const [currentStudent, setCurrentStudent] = useState<Student | null>(null);
  const [currentFaculty, setCurrentFaculty] = useState<Faculty | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [students, setStudents] = useState<Student[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activeSession, setActiveSession] = useState<SessionData | null>(null);

  // Auth state listener
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async user => {
      setCurrentUser(user);
      if (user) {
        // Fetch user role from Firestore
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists) {
          const role = userDoc.data()?.role;
          setUserRole(role);
          if (role === 'student') {
             const studentDoc = await db.collection('students').doc(user.uid).get();
             if(studentDoc.exists) {
                setCurrentStudent({ uid: user.uid, ...studentDoc.data() } as Student);
             }
             setCurrentFaculty(null);
          } else if (role === 'faculty') {
            const facultyDoc = await db.collection('faculty').doc(user.uid).get();
            if (facultyDoc.exists) {
                setCurrentFaculty({ uid: user.uid, ...facultyDoc.data() } as Faculty);
            }
            setCurrentStudent(null);
          } else {
            setCurrentStudent(null);
            setCurrentFaculty(null);
          }
        } else {
            // Handle case where user exists in Auth but not in users collection
            setUserRole(null); 
        }
      } else {
        setUserRole(null);
        setCurrentStudent(null);
        setCurrentFaculty(null);
      }
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  // Firestore listeners
  useEffect(() => {
    if (!currentUser) {
        setStudents([]);
        setAttendance([]);
        setTimetable([]);
        return;
    }

    const sortTimetable = (timetableData: TimetableEntry[]) => {
        const daysOfWeekOrder: TimetableEntry['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        timetableData.sort((a, b) => {
            const dayComparison = daysOfWeekOrder.indexOf(a.day) - daysOfWeekOrder.indexOf(b.day);
            if (dayComparison !== 0) return dayComparison;
            if (a.time && b.time) return a.time.localeCompare(b.time);
            return 0;
        });
        return timetableData;
    };

    let unsubTimetable: (() => void) | undefined;
    let unsubAttendance: (() => void) | undefined;
    let unsubStudents: (() => void) | undefined;
    let unsubFaculty: (() => void) | undefined;
    
    const userDepartment = userRole === 'faculty' ? currentFaculty?.department : currentStudent?.department;

    if (userDepartment) {
         unsubTimetable = db.collection('timetable')
            .where('department', '==', userDepartment)
            .onSnapshot(snapshot => {
                const timetableData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TimetableEntry));
                setTimetable(sortTimetable(timetableData));
            }, err => {
                console.error("Error fetching department timetable:", err);
                setTimetable([]);
            });
    } else {
        setTimetable([]);
    }

    if (userRole === 'faculty') {
        if (currentFaculty?.department) {
            unsubStudents = db.collection('students')
                .where('department', '==', currentFaculty.department)
                .onSnapshot(snapshot => {
                    const studentData = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as Student));
                    setStudents(studentData);
                });
        }

        unsubAttendance = db.collection('attendance').orderBy('date', 'desc').onSnapshot(snapshot => {
            const attendanceData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord));
            setAttendance(attendanceData);
        });
        
        unsubFaculty = db.collection('faculty').doc(currentUser.uid).onSnapshot(doc => {
            if (doc.exists) {
                setCurrentFaculty({ uid: doc.id, ...doc.data() } as Faculty);
            }
        });
    } else if (userRole === 'student') {
        unsubAttendance = db.collection('attendance')
            .where('studentId', '==', currentUser.uid)
            .onSnapshot(snapshot => {
                const attendanceData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord));
                attendanceData.sort((a, b) => b.date.localeCompare(a.date));
                setAttendance(attendanceData);
            }, err => {
                console.error("Error fetching student attendance:", err);
            });
    }

    return () => {
        if (unsubTimetable) unsubTimetable();
        if (unsubAttendance) unsubAttendance();
        if (unsubStudents) unsubStudents();
        if (unsubFaculty) unsubFaculty();
    };
}, [currentUser, userRole, currentStudent, currentFaculty]);


  const signUp = async (email: string, password: string, role: 'student' | 'faculty', details: any) => {
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    const user = userCredential.user;
    if (!user) throw new Error("Could not create user.");

    // Create a document in 'users' collection to store the role
    await db.collection('users').doc(user.uid).set({ role, email });

    // If student, create a document in 'students' collection
    if (role === 'student') {
        const studentData: Omit<Student, 'uid'> = {
            rollNo: details.rollNo,
            name: details.name,
            email: email,
            department: details.department,
            subjects: [],
            registeredFace: details.face,
        };
      await db.collection('students').doc(user.uid).set(studentData);
    } else if (role === 'faculty') {
        const facultyData = {
            name: details.name,
            email: email,
            department: details.department,
            subjects: details.subjects || [],
        };
        await db.collection('faculty').doc(user.uid).set(facultyData);
    }
  };

  const login = async (email: string, password: string) => {
    await auth.signInWithEmailAndPassword(email, password);
  };

  const logout = async () => {
    await auth.signOut();
  };

  const addAttendanceRecord = async (record: Omit<AttendanceRecord, 'id'>) => {
    await db.collection('attendance').add(record);
  };
  
  const deleteStudent = async (uid: string) => {
      try {
          const batch = db.batch();

          // 1. Delete the student document
          const studentRef = db.collection('students').doc(uid);
          batch.delete(studentRef);

          // 2. Delete the user role document
          const userRef = db.collection('users').doc(uid);
          batch.delete(userRef);

          // 3. Find and delete all attendance records for the student
          const attendanceQuery = db.collection('attendance').where('studentId', '==', uid);
          const attendanceSnapshot = await attendanceQuery.get();
          if (!attendanceSnapshot.empty) {
              attendanceSnapshot.forEach(doc => {
                  batch.delete(doc.ref);
              });
          }

          // Commit the batch
          await batch.commit();
          
          alert("Student and all their attendance records have been deleted. Note: The auth user is not deleted from client-side for security reasons.");
      } catch (error) {
          console.error("Error deleting student and their data:", error);
          alert("Failed to delete student. See console for details.");
      }
  };
  
  const markManualAttendance = async (studentUid: string, subject: string) => {
      const student = students.find(s => s.uid === studentUid);
      if (!student) return;
      
      const newRecord: Omit<AttendanceRecord, 'id'> = {
        studentId: student.uid,
        studentName: student.name,
        subject: subject,
        date: new Date().toISOString().split('T')[0],
        status: 'present',
      };
      await addAttendanceRecord(newRecord);
  };
  
  const addTimetableEntry = async (entry: Omit<TimetableEntry, 'id' | 'facultyId' | 'facultyName' | 'department'>) => {
    if (!currentUser || !currentFaculty?.department) throw new Error("Faculty user or department not properly loaded.");
    const newEntry = {
        ...entry,
        department: currentFaculty.department,
        facultyId: currentUser.uid,
        facultyName: currentFaculty.name,
    };
    await db.collection('timetable').add(newEntry);
  };

  const updateTimetableEntry = async (entry: TimetableEntry) => {
    const { id, ...data } = entry;
    if ((!data.facultyId || !data.facultyName) && currentUser && currentFaculty) {
        data.facultyId = currentUser.uid;
        data.facultyName = currentFaculty.name;
    }
    await db.collection('timetable').doc(id).update(data);
  };

  const deleteTimetableEntry = async (id: string) => {
    await db.collection('timetable').doc(id).delete();
  };
  
  const updateStudentProfile = async (details: Partial<Omit<Student, 'uid' | 'email' | 'department' | 'subjects'>>) => {
      if (!currentUser) throw new Error("Authentication error: No user is logged in.");
      // Student profile editing from the portal has been disabled. This function is a no-op.
  };

  const updateFacultyProfile = async (details: Partial<Omit<Faculty, 'uid' | 'email' | 'department' | 'subjects'>>) => {
    if (!currentUser) throw new Error("Authentication error: No user is logged in.");
    
    const updateData: Partial<Faculty> = {};
    if (details.name && details.name.trim()) {
        updateData.name = details.name.trim();
    }
    if (details.profilePicture) {
        updateData.profilePicture = details.profilePicture;
    }

    if (Object.keys(updateData).length === 0) {
        console.warn("Update profile called with no data to update.");
        return;
    }

    await db.collection('faculty').doc(currentUser.uid).update(updateData);
  };

  const sendPasswordReset = async (email: string) => {
    if (!email.trim()) throw new Error("Email address is required.");
    await auth.sendPasswordResetEmail(email);
  };

  const deleteAttendanceRecord = useCallback(async (id: string) => {
    if (!id) throw new Error("Record ID is required for deletion.");
    await db.collection('attendance').doc(id).delete();
  }, []);
  
  const deleteMultipleAttendanceRecords = useCallback(async (ids: string[]) => {
    if (!ids || ids.length === 0) {
      console.warn("No record IDs provided for deletion.");
      return;
    }

    const batch = db.batch();
    ids.forEach(id => {
        const docRef = db.collection('attendance').doc(id);
        batch.delete(docRef);
    });

    await batch.commit();
  }, []);

  const deleteAllAttendanceRecords = useCallback(async () => {
    if (userRole !== 'faculty' || !currentFaculty || !currentFaculty.subjects || currentFaculty.subjects.length === 0) {
        const errorMsg = "Operation cancelled: Not a faculty or no subjects assigned.";
        console.warn(errorMsg);
        throw new Error(errorMsg);
    }

    const facultySubjects = currentFaculty.subjects;
    
    // Fetch all attendance records and filter client-side to avoid 'in' query limitations.
    const attendanceRef = db.collection('attendance');
    const snapshot = await attendanceRef.get();

    const recordsToDelete = snapshot.docs.filter(doc => {
        const data = doc.data() as AttendanceRecord;
        return facultySubjects.includes(data.subject);
    });

    if (recordsToDelete.length === 0) {
      console.warn("No attendance records to delete for this faculty's subjects.");
      return;
    }

    const BATCH_SIZE = 500;
    const promises = [];

    for (let i = 0; i < recordsToDelete.length; i += BATCH_SIZE) {
      const batch = db.batch();
      const chunk = recordsToDelete.slice(i, i + BATCH_SIZE);
      chunk.forEach(doc => {
        batch.delete(doc.ref);
      });
      promises.push(batch.commit());
    }

    await Promise.all(promises);
  }, [userRole, currentFaculty]);


  const value = {
    currentUser,
    userRole,
    currentStudent,
    currentFaculty,
    loadingAuth,
    students,
    timetable,
    addTimetableEntry,
    updateTimetableEntry,
    deleteTimetableEntry,
    attendance,
    activeSession,
    setActiveSession,
    signUp,
    login,
    logout,
    addAttendanceRecord,
    deleteStudent,
    markManualAttendance,
    updateStudentProfile,
    updateFacultyProfile,
    sendPasswordReset,
    deleteAttendanceRecord,
    deleteMultipleAttendanceRecords,
    deleteAllAttendanceRecords,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
