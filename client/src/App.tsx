import { Navigate, Route, Routes } from "react-router-dom";
import { ReactNode } from "react";
import { Role, useAuth } from "./auth";
import { Spinner } from "./components/ui";
import Layout from "./components/Layout";
import { ForgotPassword, Login, Register, ResetPassword, Verify } from "./pages/AuthPages";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import Expenses from "./pages/Expenses";
import Contacts from "./pages/Contacts";
import Purchasing from "./pages/Purchasing";
import Invoices from "./pages/Invoices";
import Payroll from "./pages/Payroll";
import Investors from "./pages/Investors";
import Team from "./pages/Team";
import Landing from "./pages/Landing";

function Protected({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!me) return <Navigate to="/welcome" replace />;
  if (!me.memberships.length) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}
function Only({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { role } = useAuth();
  return role && roles.includes(role) ? <>{children}</> : <Navigate to="/" replace />;
}
function Guest({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  if (loading) return <Spinner />;
  return me ? <Navigate to="/" replace /> : <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/welcome" element={<Landing />} />
      <Route path="/login" element={<Guest><Login /></Guest>} />
      <Route path="/register" element={<Guest><Register /></Guest>} />
      <Route path="/forgot-password" element={<Guest><ForgotPassword /></Guest>} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="sales" element={<Only roles={["OWNER", "MANAGER", "EMPLOYEE"]}><Sales /></Only>} />
        <Route path="products" element={<Only roles={["OWNER", "MANAGER", "EMPLOYEE"]}><Products /></Only>} />
        <Route path="contacts" element={<Only roles={["OWNER", "MANAGER", "EMPLOYEE"]}><Contacts /></Only>} />
        <Route path="invoices" element={<Only roles={["OWNER", "MANAGER", "EMPLOYEE"]}><Invoices /></Only>} />
        <Route path="purchasing" element={<Only roles={["OWNER", "MANAGER"]}><Purchasing /></Only>} />
        <Route path="payroll" element={<Only roles={["OWNER"]}><Payroll /></Only>} />
        <Route path="investors" element={<Only roles={["OWNER", "INVESTOR"]}><Investors /></Only>} />
        <Route path="team" element={<Only roles={["OWNER"]}><Team /></Only>} />
        <Route path="expenses" element={<Only roles={["OWNER", "MANAGER"]}><Expenses /></Only>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
