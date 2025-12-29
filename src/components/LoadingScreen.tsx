import '../styles/LoadingScreen.css';

export const LoadingScreen: React.FC = () => {
  return (
    <div className="loading-screen">
      <div className="loading-content">
        <h1 className="nova-logo">
          <span className="nova-logo-n">n</span>
          <span className="nova-logo-o">
            <svg className="clock-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
              <line x1="12" y1="12" x2="12" y2="7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              <line x1="12" y1="12" x2="16" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </span>
          <span className="nova-logo-v">v</span>
          <span className="nova-logo-a">a</span>
        </h1>
        <div className="loading-spinner">
          <div className="spinner-arc"></div>
        </div>
      </div>
    </div>
  );
};

