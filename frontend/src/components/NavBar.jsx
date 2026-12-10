import { Link, NavLink, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';

// Role-aware navigation (FB-28): the Admin link shows only for admins.
export function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <Link to="/" className="brand">4Sport</Link>
      {user && (
        <nav className="nav-links">
          <NavLink to="/facilities">Facilities</NavLink>
          {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
      )}
      <div className="nav-user">
        {user ? (
          <>
            <span className="user-name">{user.fullName || user.email}</span>
            <span className={`role-badge role-${user.role}`}>{user.role}</span>
            <button type="button" className="link-button" onClick={signOut}>Sign out</button>
          </>
        ) : (
          <NavLink to="/login">Sign in</NavLink>
        )}
      </div>
    </header>
  );
}
