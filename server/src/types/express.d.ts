declare global {
  namespace Express {
    interface Request {
      user?: { id: string; phone: string | null; role: string }
      /** Vai trò của req.user trong gia đình :fid — gán bởi requireFamilyMember. */
      familyRole?: 'admin' | 'member' | 'elder'
      /** Admin hệ thống đã xác thực bằng token aud="admin" — gán bởi requireAdminToken (chỉ /v1/admin/*). */
      admin?: { email: string }
    }
  }
}

export {}
