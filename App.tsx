import React from 'react';
import { AppProvider, useAppContext } from './context/AppContext';
import FacultyPortal from './components/FacultyPortal';
import StudentPortal from './components/StudentPortal';
import Auth from './components/Auth';
import { ThemeProvider } from './context/ThemeContext';

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppProvider>
        <Main />
      </AppProvider>
    </ThemeProvider>
  );
};

const Main: React.FC = () => {
    const { currentUser, userRole, loadingAuth } = useAppContext();

    const renderContent = () => {
        if (loadingAuth) {
            return (
                <div className="flex items-center justify-center h-screen">
                    <svg className="animate-spin h-10 w-10 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                </div>
            );
        }

        if (!currentUser) {
            return <Auth />;
        }

        if (userRole === 'faculty') {
            return <FacultyPortal />;
        }
        if (userRole === 'student') {
            return <StudentPortal />;
        }
        
        // This can happen briefly while the userRole is being fetched after login
        return <p>Verifying user role...</p>;
    };
    
    // The portals handle their own layout. The centering classes are for the Auth component.
    const wrapperClasses = currentUser && userRole
      ? "" 
      : "flex flex-col items-center justify-center p-4";

    return (
        <div className={`min-h-screen bg-cyan-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors duration-300 ${wrapperClasses}`}>
           {renderContent()}
        </div>
    );
}

export default App;