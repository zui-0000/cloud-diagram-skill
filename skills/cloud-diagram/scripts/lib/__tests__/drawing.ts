import { clouds } from "../../providers/index.ts";
import { checkDrawing } from "../check/checkDrawing.ts";
import { readDrawio } from "../read/readDrawio.ts";

const { aws: awsCloud } = clouds;
if (!awsCloud) throw new Error("aws が無い");
export const aws = awsCloud;

export const problemsIn = (content: string): string[] =>
  checkDrawing(readDrawio(content), [aws]).problems;

export const model = (cells: string): string =>
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;
export const icon = (id: string, x: number, y: number, name = "s3"): string =>
  `<mxCell id="${id}" value="Amazon ${id}" style="shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${name};verticalLabelPosition=bottom;verticalAlign=top;fontSize=12;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="60" height="60" as="geometry"/></mxCell>`;
export const line = (
  id: string,
  from: string,
  to: string,
  style: string,
  points = "",
): string =>
  `<mxCell id="${id}" style="edgeStyle=orthogonalEdgeStyle;${style}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"><Array as="points">${points}</Array></mxGeometry></mxCell>`;
export const RIGHT_TO_LEFT = "exitX=1;exitY=0.5;entryX=0;entryY=0.5;";

export const vpc = (
  id: string,
  x: number,
  y: number,
  icon = "group_vpc2",
): string =>
  `<mxCell id="${id}" value="${id}" style="shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.${icon};align=left;verticalAlign=top;spacingLeft=30;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="200" height="200" as="geometry"/></mxCell>`;

export const box = (id: string, x: number, y: number, more = ""): string =>
  `<mxCell id="${id}" value="${id}" style="rounded=1;whiteSpace=wrap;html=1;${more}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="60" height="60" as="geometry"/></mxCell>`;
