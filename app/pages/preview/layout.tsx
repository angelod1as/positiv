import { Outlet } from "react-router"
import { CenteredLayout } from "~/components/layouts/centered-layout"

const Layout = () => (
  <CenteredLayout>
    <Outlet />
  </CenteredLayout>
)

export default Layout
