import { withAuth } from "next-auth/middleware"

export default withAuth({
  callbacks: {
    authorized({ req, token }) {
      // Allow access to auth routes
      if (req.nextUrl.pathname.startsWith('/auth')) {
        return true
      }
      
      // Require auth for everything else
      return !!token
    },
  },
})

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
