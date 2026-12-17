import { ActionIcon, Menu } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import { INITIALS_VARIANT } from '../../theme/theme';
import { useMe } from './api';
import { initialsOf } from './initials';
import { useSignOut } from './signOut';
import { ThemeChoice } from './ThemeChoice';
import './auth.css';

/** The round button with your initials, and its menu: who you are, the theme and Sign out. */
export function UserMenu() {
  const me = useMe();
  const signOut = useSignOut();
  if (!me.data) return null;
  const { name, email } = me.data;

  return (
    <Menu position="bottom-end" width={260} shadow="md" radius={12}>
      <Menu.Target>
        <ActionIcon variant={INITIALS_VARIANT} aria-label={name}>
          {initialsOf(name)}
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <div className="user-menu-who">
          <p className="user-menu-name">{name}</p>
          {/* With no display name, the name is the email already. */}
          {email !== name ? <p className="user-menu-email">{email}</p> : null}
        </div>
        <Menu.Divider />
        <Menu.Label>Theme</Menu.Label>
        <div className="user-menu-theme">
          <ThemeChoice />
        </div>
        <Menu.Divider />
        <Menu.Item
          leftSection={<IconLogout size={16} stroke={1.75} aria-hidden />}
          onClick={() => void signOut()}
        >
          Sign out
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
