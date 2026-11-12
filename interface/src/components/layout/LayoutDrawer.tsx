import { FC } from 'react';
import { Box, Divider, Drawer, Toolbar, Typography, IconButton, Tooltip } from '@mui/material';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';

import fridgeLogo from '../../assets/fridgeControl.png';
import { PROJECT_NAME } from '../../api/env';
import LayoutMenu from './LayoutMenu';
import { DRAWER_WIDTH } from './Layout';

interface LayoutDrawerProps {
  mobileOpen: boolean;
  onClose: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

const LayoutDrawer: FC<LayoutDrawerProps> = ({
  mobileOpen,
  onClose,
  sidebarCollapsed = false,
  onToggleSidebar
}) => {
  const drawer = (
    <>
      <Toolbar disableGutters>
        <Box display="flex" alignItems="center" justifyContent="space-between" px={2} width="100%">
          <Box display="flex" alignItems="center">
            <Box
              component="img"
              src={fridgeLogo}
              alt={PROJECT_NAME}
              sx={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                mr: 1.5,
                flexShrink: 0,
                boxShadow: '0 0 12px rgba(0, 229, 255, 0.35)'
              }}
            />
            <Typography variant="h6" color="textPrimary" fontWeight={700} noWrap sx={{ letterSpacing: '0.5px' }}>
              {PROJECT_NAME}
            </Typography>
          </Box>
          {onToggleSidebar && (
            <Tooltip title="Ocultar menú lateral (Maximizar espacio)">
              <IconButton
                size="small"
                onClick={onToggleSidebar}
                sx={{ display: { xs: 'none', md: 'inline-flex' }, color: 'text.secondary' }}
              >
                <MenuOpenIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        <Divider absolute />
      </Toolbar>
      <Divider />
      <LayoutMenu />
    </>
  );

  return (
    <Box
      component="nav"
      sx={{
        width: sidebarCollapsed ? 0 : { md: DRAWER_WIDTH },
        flexShrink: { md: 0 },
        transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1)'
      }}
    >
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        ModalProps={{
          keepMounted: true,
        }}
        sx={{
          display: sidebarCollapsed ? 'block' : { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
        }}
      >
        {drawer}
      </Drawer>
      {!sidebarCollapsed && (
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
          open
        >
          {drawer}
        </Drawer>
      )}
    </Box>
  );
};

export default LayoutDrawer;
