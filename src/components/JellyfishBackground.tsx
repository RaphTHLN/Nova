import '../styles/JellyfishBackground.css';

interface JellyfishBackgroundProps {
  imageUrl: string;
}

export const JellyfishBackground: React.FC<JellyfishBackgroundProps> = ({ imageUrl }) => {
  return (
    <div 
      className="jellyfish-background"
      style={{
        backgroundImage: `url(${imageUrl})`
      }}
    />
  );
};

