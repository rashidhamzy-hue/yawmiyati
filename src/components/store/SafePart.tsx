import {Component,type ErrorInfo,type ReactNode} from "react";
import {captureError} from "@/lib/monitoring/sentry-client";

/**
 * One optional part of a page (13 Dec 2026, Sentry YAWMIYATI-STOREFRONT-3/5). When a part throws while it renders,
 * only that part disappears (or shows its fallback); the rest of the page stays and the error is still reported.
 * Before this, one bad amount in the free-delivery bar reached the root error page and the shopper saw
 * «حدث خطأ غير متوقع» instead of the product.
 */
export class SafePart extends Component<{name:string;children:ReactNode;fallback?:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error:unknown,info:ErrorInfo){captureError(error,{boundary:"safe_part",part:this.props.name,stack:info.componentStack?.slice(0,2000)});}
 render(){return this.state.failed?(this.props.fallback??null):this.props.children;}
}
