import React from 'react';
import clubProLogoImg from '../assets/clubpro-logo.webp';

interface ClubProLogoProps {
  className?: string;
}

export const ClubProLogo: React.FC<ClubProLogoProps> = ({
  className = 'h-[34px] sm:h-[38px] md:h-[42px] w-auto',
}) => {
  return (
    <img
      src={clubProLogoImg}
      alt="Club Pro Manufacturing USA"
      className={`object-contain block select-none ${className}`}
      draggable={false}
    />
  );
};

export default ClubProLogo;
