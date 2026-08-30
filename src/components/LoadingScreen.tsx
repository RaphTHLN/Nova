import '../styles/LoadingScreen.css';

export const LoadingScreen: React.FC = () => {
  return (
    <div
      className="loading-screen"
      style={{
        backgroundImage: `url(/backgrounds/Ocean.png)`,
        backgroundSize: 'cover',
        backgroundPosition: 'center'
      }}
    >
      <div className="loading-content">
        <h1 className="nova-logo">
          <img src="/Logo.png" alt="Nova" className="loading-logo" />
        </h1>
        <div className="loading-spinner">
          <div className="spinner-arc"></div>
        </div>
      </div>
    </div>
  );
};

