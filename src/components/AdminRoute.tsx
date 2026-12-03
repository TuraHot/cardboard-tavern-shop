import React from "react";
import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { PageLoader } from "./PageLoader";

/**
 * Guards admin-only routes. Non-admin visitors are redirected to the
 * read-only player view of the same tournament (or home if no id).
 */
export const AdminRoute: React.FC<{ children: React.ReactElement }> = ({
  children,
}) => {
  const { isAdmin, loading } = useAuth();
  const { id } = useParams<{ id: string }>();

  if (loading) {
    return <PageLoader />;
  }

  if (!isAdmin) {
    return <Navigate to={id ? `/tournament/${id}` : "/"} replace />;
  }

  return children;
};
