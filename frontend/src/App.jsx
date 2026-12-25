import { Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import { GuestOnlyRoute, ProtectedRoute } from './components/ProtectedRoute';
import Home from './pages/Home';
import Discover from './pages/Discover';
import ProfileDetail from './pages/ProfileDetail';
import ProfileForm from './pages/ProfileForm';
import ListingForm from './pages/ListingForm';
import MyListings from './pages/MyListings';
import Matches from './pages/Matches';
import Login from './pages/Login';
import Signup from './pages/Signup';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="discover" element={<Discover />} />
        <Route path="profile/:id" element={<ProfileDetail />} />

        <Route element={<GuestOnlyRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="profile/setup" element={<ProfileForm mode="setup" />} />
          <Route path="profile/edit" element={<ProfileForm mode="edit" />} />
          <Route path="listings/new" element={<ListingForm mode="create" />} />
          <Route path="listings/mine" element={<MyListings />} />
          <Route path="listings/:id/edit" element={<ListingForm mode="edit" />} />
          <Route path="matches" element={<Matches />} />
          <Route path="matches/:conversationId" element={<Matches />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
