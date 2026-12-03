import React, { useState, useEffect } from 'react';
import { NationConfig } from '../utils/nations';

interface NationIconProps {
  config: NationConfig;
  className?: string;
  withShadow?: boolean;
}

export const NationIcon: React.FC<NationIconProps> = ({
  config,
  className = 'w-4 h-4',
  withShadow = false,
}) => {
  const [imgSrc, setImgSrc] = useState<string | undefined>(
    config.iconUrl || config.fallbackIconUrl
  );
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setImgSrc(config.iconUrl || config.fallbackIconUrl);
    setHasError(false);
  }, [config.iconUrl, config.fallbackIconUrl]);

  const handleImgError = () => {
    if (imgSrc !== config.fallbackIconUrl && config.fallbackIconUrl) {
      setCurrentOrFallback(config.fallbackIconUrl);
    } else {
      setHasError(true);
    }
  };

  function setCurrentOrFallback(nextSrc: string) {
    setImgSrc(nextSrc);
  }

  if (imgSrc && !hasError) {
    return (
      <img
        src={imgSrc}
        alt={config.name}
        className={`${className} object-contain shrink-0 ${withShadow ? 'drop-shadow' : ''}`}
        loading="eager"
        onError={handleImgError}
      />
    );
  }

  return <span className="text-xs leading-none shrink-0 opacity-90">{config.iconSymbol}</span>;
};
