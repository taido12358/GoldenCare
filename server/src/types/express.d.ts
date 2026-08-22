declare global {
  namespace Express {
    interface Request {
      user?: { id: string; phone: string | null; role: string }
      /** Vai trò của req.user trong gia đình :fid — gán bởi requireFamilyMember. */
      familyRole?: 'admin' | 'member' | 'elder'
    }
  }
}

export {}
