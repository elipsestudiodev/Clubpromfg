import { useState, useMemo, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
// import Header from './components/Header';
import LandingPage from './components/LandingPage';
import BrandSelector, { type BrandOption } from './components/BrandSelector';
import CustomizerPage from './components/CustomizerPage';
import LoadingPage from './components/LoadingPage';
import ContactDrawer from './components/ContactDrawer';
import { preloadAllImages } from './utils/preloadImages';
import { ClubProDataProvider } from './context/ClubProDataContext';

function extractCustomizerModel(pathname: string): string | null {
  const match = pathname.match(/^\/(?:product|customizer)(?:\/([^/?#]+))?/i);
  if (!match) return null;
  return match[1] ? decodeURIComponent(match[1]) : 'club-car';
}

function App() {
  const [isContactDrawerOpen, setIsContactDrawerOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(false);
  const saveTimerRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    preloadAllImages();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleStartBuild = () => {
    navigate('/brands');
  };

  const handleSelectBrand = (brand: BrandOption) => {
    navigate(`/product/${brand.id}`, { state: { showExperienceLoading: true } });
  };

  const handleSaveBuild = () => {
    setSaveFeedback(true);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(false);
    }, 2400);
  };

  const handleContactUs = () => {
    setIsContactDrawerOpen(true);
  };

  // const isLoadingRoute = location.pathname === '/loading';
  // const isLandingRoute = location.pathname === '/';
  const isCustomizerRoute =
    location.pathname.startsWith('/product') || location.pathname.startsWith('/customizer');

  const routeModel = extractCustomizerModel(location.pathname);
  const activeCustomizerModel = isCustomizerRoute ? routeModel : null;
  const shouldKeepCustomizerMounted = Boolean(activeCustomizerModel && isCustomizerRoute);

  const activeBrandName = useMemo(() => {
    const modelParam = (activeCustomizerModel || '').toLowerCase();
    if (modelParam.includes('liberty')) return 'EZGO Liberty';
    if (modelParam.includes('yamaha')) return 'Yamaha';
    if (modelParam.includes('ezgo') || modelParam.includes('e-z-go')) return 'EZGO';
    if (modelParam.includes('club')) return 'Club Car';
    if (modelParam.includes('carryall')) return 'Carryall';
    if (modelParam.includes('umax')) return 'Umax';
    return '';
  }, [activeCustomizerModel]);

  return (
    <ClubProDataProvider>
      <div className="flex flex-col h-full min-h-0 w-full overflow-hidden bg-white">
      {/* {!isLoadingRoute && !isCustomizerRoute && (
        <Header
          variant={isLandingRoute ? 'landing' : 'default'}
          onSaveBuild={handleSaveBuild}
          onContactUs={handleContactUs}
          saveFeedback={saveFeedback}
        />
      )} */}

      <div className="relative flex-1 min-h-0 w-full flex flex-col overflow-hidden">
        {shouldKeepCustomizerMounted && activeCustomizerModel && (
          <div
            className={
              isCustomizerRoute
                ? 'relative z-10 flex-1 min-h-0 h-full w-full flex flex-col'
                : 'absolute inset-0 z-0 opacity-0 invisible pointer-events-none flex flex-col'
            }
            aria-hidden={!isCustomizerRoute}
          >
            <CustomizerPage
              modelParam={activeCustomizerModel}
              onSaveBuild={handleSaveBuild}
              onContactUs={handleContactUs}
              saveFeedback={saveFeedback}
            />
          </div>
        )}

        <Routes>
          <Route path="/loading" element={<LoadingPage />} />

          <Route path="/" element={<LandingPage onStartBuild={handleStartBuild} />} />

          <Route
            path="/brands"
            element={<BrandSelector onSelectBrand={handleSelectBrand} />}
          />

          <Route path="/product" element={null} />
          <Route path="/product/:model" element={null} />
          <Route path="/customizer" element={<Navigate to="/product/club-car" replace />} />
          <Route path="/customizer/:model" element={null} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      <ContactDrawer
        isOpen={isContactDrawerOpen}
        onClose={() => setIsContactDrawerOpen(false)}
        initialBrand={activeBrandName}
      />
      </div>
    </ClubProDataProvider>
  );
}

export default App;
