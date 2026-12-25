import {createFileRoute,Outlet} from "@tanstack/react-router";
export const Route=createFileRoute("/sa")({
 component:()=> <Outlet/>
});
