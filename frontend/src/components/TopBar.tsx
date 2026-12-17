import { SearchBox } from '../features/search/SearchBox';
import { UserMenu } from '../features/auth/UserMenu';

/** Along the top of the main area, on the page background: the search box on the left, and the
 * button with your initials on the right. */
export function TopBar() {
  return (
    <div className="top-bar">
      <div role="search">
        <SearchBox />
      </div>
      <UserMenu />
    </div>
  );
}
