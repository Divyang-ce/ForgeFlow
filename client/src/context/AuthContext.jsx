import {
  createContext,
  useContext,
  useState,
  useEffect,
} from 'react';

import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('forgeflow_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      localStorage.removeItem('forgeflow_user');
      return null;
    }
  });

  const [token, setToken] = useState(
    () => localStorage.getItem('forgeflow_token') || null
  );

  const [loading, setLoading] = useState(true);

  // Check whether the saved token is still valid.
  useEffect(() => {
    const verifySession = async () => {
      const savedToken = localStorage.getItem('forgeflow_token');

      if (!savedToken) {
        setUser(null);
        setToken(null);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/profile', {
          headers: {
            Authorization: `Bearer ${savedToken}`,
          },
        });

        const currentUser = response.data.data.user;

        setUser(currentUser);
        setToken(savedToken);

        localStorage.setItem(
          'forgeflow_user',
          JSON.stringify(currentUser)
        );
      } catch {
        localStorage.removeItem('forgeflow_token');
        localStorage.removeItem('forgeflow_user');

        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  // Login user using the existing backend API.
  const login = async (email, password) => {
    const response = await api.post('/auth/login', {
      email,
      password,
    });

    const { user: loggedInUser, token: authToken } =
      response.data.data;

    localStorage.setItem('forgeflow_token', authToken);

    localStorage.setItem(
      'forgeflow_user',
      JSON.stringify(loggedInUser)
    );

    setToken(authToken);
    setUser(loggedInUser);

    return loggedInUser;
  };

  // Register a new user using the existing backend API.
  // Public registration creates an inactive OPERATOR pending admin approval.
  const register = async ({ name, email, password, phone }) => {
    const response = await api.post('/auth/register', {
      name,
      email,
      password,
      ...(phone ? { phone } : {}),
    });

    const payload = response.data?.data || {};
    const registeredUser = payload.user;
    const authToken = payload.token;

    if (authToken && registeredUser) {
      localStorage.setItem('forgeflow_token', authToken);
      localStorage.setItem(
        'forgeflow_user',
        JSON.stringify(registeredUser)
      );
      setToken(authToken);
      setUser(registeredUser);
    }

    return {
      user: registeredUser,
      pendingApproval: Boolean(response.data?.pendingApproval || !authToken),
      message:
        response.data?.message ||
        'Account created successfully. An administrator must activate your account before you can sign in.',
    };
  };

  // Logout user.
  const logout = () => {
    localStorage.removeItem('forgeflow_token');
    localStorage.removeItem('forgeflow_user');

    setToken(null);
    setUser(null);
  };

  // Update the logged-in user after the profile is saved on the server.
  const updateUser = (updatedUser) => {
    setUser(updatedUser);

    localStorage.setItem(
      'forgeflow_user',
      JSON.stringify(updatedUser)
    );
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    login,
    register,
    logout,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for accessing authentication.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used inside an AuthProvider'
    );
  }

  return context;
}