import React from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const LoadingSpinner = ({ message, fullScreen = false }) => {
  const { t } = useTranslation();
  const displayMessage = message || t('common.loading');

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-slate-50/80 backdrop-blur-xs flex flex-col items-center justify-center z-50">
        <Loader2 className="w-10 h-10 text-brand-600 animate-spin" />
        <p className="mt-4 text-sm font-medium text-slate-600">{displayMessage}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
      <p className="mt-3 text-xs font-medium text-slate-500">{displayMessage}</p>
    </div>
  );
};

export default LoadingSpinner;

