// Se carga bajo demanda cuando el usuario activa la gráfica: chart.js y el plugin de zoom van en su propio chunk.
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  type ChartData,
  type ChartOptions,
} from "chart.js";
import zoomPlugin from "chartjs-plugin-zoom";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, zoomPlugin);

interface ProgressChartProps {
  data: ChartData<"line">;
  options: ChartOptions<"line">;
}

export default function ProgressChart({ data, options }: ProgressChartProps) {
  return <Line data={data} options={options} />;
}
