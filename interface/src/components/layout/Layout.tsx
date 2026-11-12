
import { FC, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { Box, Toolbar } from '@mui/material';

import { PROJECT_NAME } from '../../api/env';
import { RequiredChildrenProps } from '../../utils';

import LayoutDrawer from './LayoutDrawer';
import LayoutAppBar from './LayoutAppBar';
import { LayoutContext } from './context';

export const DRAWER_WIDTH = 280;

const Layout: FC<RequiredChildrenProps> = ({ children }) => {

  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fridgecontrol_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [title, setTitle] = useState(PROJECT_NAME);
  const { pathname } = useLocation();

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fridgecontrol_sidebar_collapsed', String(next));
      } catch {
        // Ignorar restricciones
      }
      return next;
    });
  };

  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <LayoutContext.Provider value={{ title, setTitle }}>
      <LayoutAppBar
        title={title}
        onToggleDrawer={handleDrawerToggle}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={handleToggleSidebar}
      />
      <LayoutDrawer
        mobileOpen={mobileOpen}
        onClose={handleDrawerToggle}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={handleToggleSidebar}
      />
      <Box
        component="main"
        sx={{
          marginLeft: sidebarCollapsed ? 0 : { md: `${DRAWER_WIDTH}px` },
          transition: 'margin-left 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
          width: sidebarCollapsed ? '100%' : { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          maxWidth: '100vw'
        }}
      >
        <Toolbar />
        {children}
      </Box>
    </LayoutContext.Provider >
  );

};

export default Layout;
