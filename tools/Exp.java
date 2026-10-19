import com.healthmarketscience.jackcess.*;
import java.io.*;
public class Exp {
  public static void main(String[] a) throws Exception {
    Database db = new DatabaseBuilder(new File(a[0])).setReadOnly(true).open();
    new File(a[1]).mkdirs();
    for (String t: db.getTableNames()) {
      Table tb=db.getTable(t);
      try (PrintWriter w=new PrintWriter(new OutputStreamWriter(new FileOutputStream(a[1]+"/"+t+".tsv"),"UTF-8"))) {
        StringBuilder h=new StringBuilder(); for(Column c:tb.getColumns()) h.append(c.getName()).append('\t'); w.println(h);
        for (Row r: tb) { StringBuilder s=new StringBuilder(); for(Column c:tb.getColumns()){Object v=r.get(c.getName()); s.append(v==null?"":v.toString().replace('\t',' ').replace("\r","").replace('\n',' ')).append('\t');} w.println(s);} }
    }
  }
}
