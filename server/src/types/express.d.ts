declare global {
  namespace Express {
    interface Request {
      user?: { id: string; phone: string | null; role: string }
      /** Vai trò của req.user trong gia đình :fid — gán bởi requireFamilyMember. */
      familyRole?: 'admin' | 'member' | 'elder'
      /** Vai trò của req.user trong dòng họ :gid (ADR-0011) — gán bởi requireGroupAccess/requireGroupRole. null = có quyền xem (thuộc 1 family trong group) nhưng chưa có row group_members (vd chưa từng được gán role cấp dòng họ). */
      groupRole?: 'group_admin' | 'group_elder' | 'group_member' | null
      /** Admin hệ thống đã xác thực bằng token aud="admin" — gán bởi requireAdminToken (chỉ /v1/admin/*). */
      admin?: { email: string; role: 'admin' | 'viewer' }
      /** jti của admin token hiện tại — dùng để revoke khi logout. */
      adminJti?: string
    }
  }
}

export {}
