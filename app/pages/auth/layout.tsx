import { Outlet } from "react-router"
import PositivWhite from "~/assets/brand/positiv-logo-white.png"
import { Link } from "~/components/atoms/link/link"
import { authLayoutCopy } from "~/copy/auth"
import { useNewDesign } from "~/lib/hooks/use-new-design"
import paths from "~/lib/paths"

const {
  root: { HOME },
} = paths

const Layout = () => {
  const newDesign = useNewDesign()

  // Under the new design the texture stands beside the form from 1024px up,
  // in its own rounded block; on a phone the form is alone. The texture is
  // drawn as the Malha mock draws it: its own colors, a touch more saturated,
  // with no shade, since only the logo sits on it. It is a layer of its own so
  // the filter leaves the logo alone.
  if (newDesign) {
    return (
      <div className="grid grow gap-6 px-4 lg:grid-cols-2 lg:py-6">
        <div className="relative isolate hidden items-center justify-center overflow-hidden rounded-cover lg:flex">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-malha saturate-130 brightness-104"
          />
          <Link to={HOME} variant="unstyled">
            <img src={PositivWhite} alt={authLayoutCopy.logoAlt} width={300} />
          </Link>
        </div>
        <div className="flex justify-center">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="grid lg:grid-cols-2 grow">
      <div className="relative hidden bg-muted bg-image lg:flex justify-center items-center">
        <Link to={HOME} variant="unstyled">
          <img src={PositivWhite} alt={authLayoutCopy.logoAlt} width={300} />
        </Link>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Layout
