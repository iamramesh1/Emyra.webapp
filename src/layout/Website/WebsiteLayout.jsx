// import React from "react";
// import WebsiteHeader from "./WebsiteHeader";
// import WebsiteFooter from "./WebsiteFooter";
// import { Outlet } from "react-router-dom";

// const WebsiteLayout = () => {
//   return (
//     <div className="website-wrapper">
//       <WebsiteHeader />
//       <main>
//         <Outlet />
//       </main>
//       <WebsiteFooter />
//     </div>
//   );
// };

// export default WebsiteLayout;
import { Outlet, useLocation } from "react-router-dom";

import WebsiteHeader from "./WebsiteHeader";
import WebsiteFooter from "./WebsiteFooter";

const WebsiteLayout = () => {
  const { pathname } = useLocation();
  const isLandingPage = pathname.startsWith("/p/");

  return (
    <div className="website-wrapper">

      {!isLandingPage && <WebsiteHeader />}

      <main className="website-main">
        <Outlet />
      </main>

      {!isLandingPage && <WebsiteFooter />}

    </div>
  );
};

export default WebsiteLayout;