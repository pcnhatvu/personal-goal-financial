import { useEffect, useState, type ReactNode } from 'react';
import { AppHeader, type ApiState, type Section } from './components/AppHeader';
import { FinancePage } from './finance/FinancePage';
import { GoalsPage } from './goals/GoalsPage';
import { checkApi } from './services/api';

const sectionFromHash = (): Section => (window.location.hash === '#/goals' ? 'goals' : 'finance');

/** Two sections in one app. Both stay mounted (only the active one is shown) so switching keeps their state. */
function App() {
  const [section, setSection] = useState<Section>(sectionFromHash);
  const [api, setApi] = useState<ApiState>('checking');

  useEffect(() => {
    const onHash = () => {
      setSection(sectionFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    checkApi().then(setApi);
  }, []);

  useEffect(() => {
    document.title = section === 'goals' ? 'Goals · Personal' : 'Finance · Personal';
  }, [section]);

  const header = (switcher: ReactNode, dataSource: 'live' | 'sample') => (
    <AppHeader section={section} api={api} dataSource={dataSource}>
      {switcher}
    </AppHeader>
  );

  return (
    <>
      <div hidden={section !== 'finance'}>
        <FinancePage renderHeader={header} reportApiState={setApi} />
      </div>
      <div hidden={section !== 'goals'}>
        <GoalsPage renderHeader={header} reportApiState={setApi} />
      </div>
    </>
  );
}

export default App;